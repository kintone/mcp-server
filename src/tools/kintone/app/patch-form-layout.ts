import { z } from "zod";
import type {
  KintoneFormLayout,
  KintoneRestAPIClient,
} from "@kintone/rest-api-client";
import { createTool } from "../../factory.js";
import { withoutAdvertisedRequired } from "../../../schema/without-advertised-required.js";
import type { KintoneToolCallback } from "../../types/tool.js";

const missingKey = (hint: string) => (issue: { input: unknown }) =>
  issue.input === undefined
    ? `Every key of an item is required. ${hint}`
    : undefined;

const itemString = () =>
  z.string({ error: missingKey('Give "" for a key that is not used.') });

const itemIndex = () =>
  z
    .number({ error: missingKey("Give the 0-based index.") })
    .int()
    .min(0);

const position = {
  group: itemString().describe(
    'Field code of the GROUP that contains the row, or "" for a row at the top level of the layout',
  ),
  row: itemIndex().describe(
    "0-based index of the row in the top-level layout, or in the layout of the GROUP given by group",
  ),
};

const elementPosition = {
  ...position,
  column: itemIndex().describe(
    "0-based index of the element in the fields of the row (or of the SUBTABLE)",
  ),
  type: itemString().describe(
    "Type of the element at that position, as returned by kintone-get-form-layout (e.g. LABEL, SPACER, SINGLE_LINE_TEXT). The call fails if it does not match",
  ),
};

const expectedCode = itemString().describe(
  'Field code of the element at that position, as returned by kintone-get-form-layout ("" for LABEL, SPACER and HR elements, which have none). The call fails if it does not match',
);

const values = {
  label: itemString().describe(
    "Text of a LABEL element, in HTML like the label returned by kintone-get-form-layout. Only LABEL elements have it",
  ),
  elementId: itemString().describe(
    "Element ID of a LABEL, SPACER or HR element. Element IDs must be unique in the form",
  ),
  width: itemString().describe(
    "Width in pixels (numeric value as string). Every element except REFERENCE_TABLE has it",
  ),
  height: itemString().describe(
    "Height in pixels (numeric value as string). Only SPACER elements have it",
  ),
  innerHeight: itemString().describe(
    "Inner height in pixels (numeric value as string). Only MULTI_LINE_TEXT and RICH_TEXT elements have it",
  ),
};

const rowDestination = {
  toGroup: itemString().describe(
    'Field code of the GROUP to put it in, or "" for the top level of the layout',
  ),
  toRow: itemIndex().describe(
    "0-based index of the row in the top-level layout, or in the layout of the GROUP given by toGroup. Equal to the number of rows for the end",
  ),
  toType: itemString().describe(
    'Type of what is now at the destination, which ends up after the moved or added item, as returned by kintone-get-form-layout; "" at the end. The call fails if it does not match',
  ),
  toCode: itemString().describe(
    'Field code of what is now at the destination; "" for LABEL, SPACER, HR and ROW, and at the end. The call fails if it does not match',
  ),
};

const elementDestination = {
  ...rowDestination,
  toColumn: itemIndex().describe(
    'When toNewRow is "": 0-based index in the fields of the row toRow, equal to the number of fields for the end. Otherwise: 0-based order in the new row',
  ),
  toNewRow: itemString().describe(
    'Name of a new row to create before the row toRow (e.g. "n1"), or "" to put it in the existing row toRow. Items with the same name go into one new row',
  ),
};

const updateSchema = z.object({
  ...elementPosition,
  code: expectedCode,
  ...values,
});
const addSchema = z.object({
  type: itemString().describe(
    "Type of the element to add: LABEL, SPACER or HR",
  ),
  ...values,
  ...elementDestination,
});
const removeSchema = z.object(elementPosition);
const moveSchema = z.object({
  ...elementPosition,
  code: expectedCode,
  ...elementDestination,
});
const rowMoveSchema = z.object({
  ...position,
  type: itemString().describe(
    "Type of the row at that position: ROW, GROUP or SUBTABLE. The call fails if it does not match",
  ),
  code: itemString().describe(
    'Field code of the GROUP or SUBTABLE at that position, or "" for a ROW. The call fails if it does not match',
  ),
  ...rowDestination,
});

type Update = z.infer<typeof updateSchema>;
type Add = z.infer<typeof addSchema>;
type Remove = z.infer<typeof removeSchema>;
type Move = z.infer<typeof moveSchema>;
type RowMove = z.infer<typeof rowMoveSchema>;
type Values = Pick<Update, keyof typeof values>;

const inputSchema = {
  app: z.string().describe("The ID of the app (numeric value as string)"),
  revision: z
    .string()
    .describe(
      'Revision returned by kintone-get-form-layout with preview: true. If it does not match the current revision of the preview layout, nothing is changed. "-1" skips the check, and is accepted only when the call has nothing but updates.',
    ),
  updates: z
    .array(withoutAdvertisedRequired(updateSchema))
    .optional()
    .describe(
      'Elements whose values to change. label, elementId, width, height and innerHeight are the new values ("" for those to leave unchanged). Example: {"group":"","row":0,"column":1,"type":"LABEL","code":"","label":"<div>Title</div>","elementId":"","width":"","height":"","innerHeight":""}',
    ),
  adds: z
    .array(withoutAdvertisedRequired(addSchema))
    .optional()
    .describe(
      'LABEL, SPACER and HR elements to add. Values left "" are set by kintone. Example: {"type":"LABEL","label":"<div>Notes</div>","elementId":"","width":"","height":"","innerHeight":"","toGroup":"","toRow":2,"toColumn":0,"toNewRow":"","toType":"SINGLE_LINE_TEXT","toCode":"title"}',
    ),
  removes: z
    .array(withoutAdvertisedRequired(removeSchema))
    .optional()
    .describe("LABEL, SPACER and HR elements to remove"),
  moves: z
    .array(withoutAdvertisedRequired(moveSchema))
    .optional()
    .describe(
      'Elements to move. Elements in a SUBTABLE can only be reordered within it. Example: {"group":"","row":3,"column":0,"type":"NUMBER","code":"amount","toGroup":"","toRow":1,"toColumn":1,"toNewRow":"","toType":"","toCode":""}',
    ),
  rowMoves: z
    .array(withoutAdvertisedRequired(rowMoveSchema))
    .optional()
    .describe(
      "Rows (ROW, GROUP or SUBTABLE) to move as a whole. GROUP and SUBTABLE rows can only be at the top level",
    ),
};

const outputSchema = {
  revision: z.string().describe("Updated app configuration revision number"),
};

const toolName = "kintone-patch-form-layout";
const toolConfig = {
  title: "Patch Form Layout",
  description:
    "Change part of the form layout of a kintone app (preview environment only) without sending the whole layout: " +
    "change values of elements, add and remove LABEL, SPACER and HR elements, move elements (into and out of GROUPs, and within a SUBTABLE), and move rows, GROUPs and SUBTABLEs. " +
    "Read the layout with kintone-get-form-layout with preview: true first. Every position in every item is a 0-based index in that result, even when other items of the same call add, remove or move elements: " +
    'group is the code of the GROUP containing the row or "" for the top level, row is the index of the row in that layout, and column is the index in the fields of the row or SUBTABLE. ' +
    "A destination is before what is now at that position, or the end when the index equals the length. " +
    "Fields cannot be added or removed here; use kintone-add-form-fields (which places a new field at the end of the layout) and kintone-delete-form-fields, then move them. " +
    "Field labels are changed with kintone-update-form-fields, and the whole layout is replaced with kintone-update-form-layout. " +
    "Rows left with no elements are removed. If any item is invalid, nothing is changed. " +
    "Read the layout again before the next change. Changes require kintone-deploy-app to apply to live app.",
  inputSchema,
  outputSchema,
};

type LayoutRow = KintoneFormLayout.OneOf;
type FieldRow = Exclude<LayoutRow, { type: "GROUP" }>;
type GroupRow = Extract<LayoutRow, { type: "GROUP" }>;
// LABEL and HR elements also carry elementId, which the client's types omit.
type LayoutField = FieldRow["fields"][number] & { elementId?: string };

type LayoutForParameter = Parameters<
  KintoneRestAPIClient["app"]["updateFormLayout"]
>[0]["layout"];
type RowForParameter = LayoutForParameter[number];
type InnerRowForParameter = Extract<RowForParameter, { type: "ROW" }>;
type FieldForParameter = InnerRowForParameter["fields"][number];

const elementTypes = ["LABEL", "SPACER", "HR"];
const END = "end";

type Before<T> = T | typeof END;
type RowTarget = Pick<RowMove, "toGroup" | "toRow" | "toType" | "toCode">;
type FieldTarget = Pick<
  Move,
  "toGroup" | "toRow" | "toColumn" | "toNewRow" | "toType" | "toCode"
>;

type FieldDestination =
  | { kind: "row"; row: FieldRow; before: Before<LayoutField> }
  | { kind: "newRow"; group: string; before: Before<LayoutRow> };

interface NewRow {
  readonly target: RowTarget;
  readonly fields: Map<number, FieldForParameter>;
}

type RowInsert =
  | { kind: "moved"; row: LayoutRow }
  | { kind: "new"; newRow: NewRow };

/**
 * What the items of a call do to the layout as read, keyed by the elements and rows they point at.
 */
interface Plan {
  readonly errors: string[];
  readonly changes: Map<LayoutField, Partial<Values>>;
  readonly removedFields: Map<LayoutField, string>;
  readonly movedRows: Map<LayoutRow, string>;
  readonly fieldInserts: Map<
    FieldRow,
    Map<Before<LayoutField>, FieldForParameter[]>
  >;
  readonly rowInserts: Map<string, Map<Before<LayoutRow>, RowInsert[]>>;
  readonly newRows: Map<string, NewRow>;
}

const append = <K, V>(map: Map<K, V[]>, key: K, value: V) =>
  map.set(key, [...(map.get(key) ?? []), value]);

const nested = <K, L, V>(map: Map<K, Map<L, V>>, key: K) => {
  const inner = map.get(key) ?? new Map<L, V>();
  map.set(key, inner);
  return inner;
};

const describePosition = (group: string, row: number, column?: number) => {
  const where =
    column === undefined ? `row ${row}` : `row ${row}, column ${column}`;
  return group === "" ? where : `${where} of GROUP "${group}"`;
};

const codeOf = (item: LayoutRow | LayoutField) =>
  "code" in item ? item.code : "";

const rowsOf = (layout: LayoutRow[], group: string): LayoutRow[] | string => {
  if (group === "") {
    return layout;
  }
  const groupRow = layout.find(
    (row): row is GroupRow => row.type === "GROUP" && row.code === group,
  );
  return groupRow?.layout ?? `there is no GROUP with code "${group}"`;
};

const locateRow = (
  layout: LayoutRow[],
  group: string,
  index: number,
): LayoutRow | string => {
  const rows = rowsOf(layout, group);
  if (typeof rows === "string") {
    return rows;
  }
  return (
    rows.at(index) ??
    `row ${index} is out of range (the layout has ${rows.length} rows)`
  );
};

const locateField = (
  layout: LayoutRow[],
  target: Remove & { code?: string },
): { row: FieldRow; field: LayoutField } | string => {
  const row = locateRow(layout, target.group, target.row);
  if (typeof row === "string") {
    return row;
  }
  if (row.type === "GROUP") {
    return `row ${target.row} is the GROUP "${row.code}"; set group to "${row.code}" to point at the elements inside it`;
  }
  const field: LayoutField | undefined = row.fields.at(target.column);
  if (field === undefined) {
    return `column ${target.column} is out of range (row ${target.row} has ${row.fields.length} elements)`;
  }
  const where = describePosition(target.group, target.row, target.column);
  if (field.type !== target.type) {
    return `the element at ${where} is ${field.type}, not ${target.type}`;
  }
  if (target.code !== undefined && codeOf(field) !== target.code) {
    return `the element at ${where} has code "${codeOf(field)}", not "${target.code}"`;
  }
  return { row, field };
};

const checkDestination = (
  found: LayoutRow | LayoutField | undefined,
  { toType, toCode }: Pick<RowTarget, "toType" | "toCode">,
  where: string,
) => {
  const type = found?.type ?? "";
  const code = found === undefined ? "" : codeOf(found);
  if (type === toType && code === toCode) {
    return undefined;
  }
  const describe = (given: string, givenCode: string) =>
    given === "" ? "the end" : `${given} "${givenCode}"`;
  return `the destination ${where} is ${describe(type, code)}, not ${describe(toType, toCode)}`;
};

const locateRowDestination = (
  layout: LayoutRow[],
  target: RowTarget,
): { group: string; before: Before<LayoutRow> } | string => {
  const rows = rowsOf(layout, target.toGroup);
  if (typeof rows === "string") {
    return rows;
  }
  if (target.toRow > rows.length) {
    return `toRow ${target.toRow} is out of range (the layout has ${rows.length} rows)`;
  }
  const before = rows.at(target.toRow);
  return (
    checkDestination(
      before,
      target,
      describePosition(target.toGroup, target.toRow),
    ) ?? { group: target.toGroup, before: before ?? END }
  );
};

const locateFieldDestination = (
  layout: LayoutRow[],
  target: FieldTarget,
): FieldDestination | string => {
  if (target.toNewRow !== "") {
    const located = locateRowDestination(layout, target);
    return typeof located === "string"
      ? located
      : { kind: "newRow", ...located };
  }
  const rows = rowsOf(layout, target.toGroup);
  if (typeof rows === "string") {
    return rows;
  }
  const row = rows.at(target.toRow);
  if (row === undefined) {
    return `toRow ${target.toRow} is out of range (the layout has ${rows.length} rows); set toNewRow to put it in a new row`;
  }
  if (row.type === "GROUP") {
    return `toRow ${target.toRow} is the GROUP "${row.code}"; set toGroup to "${row.code}" to put it inside`;
  }
  if (target.toColumn > row.fields.length) {
    return `toColumn ${target.toColumn} is out of range (row ${target.toRow} has ${row.fields.length} elements)`;
  }
  const before: LayoutField | undefined = row.fields.at(target.toColumn);
  return (
    checkDestination(
      before,
      target,
      describePosition(target.toGroup, target.toRow, target.toColumn),
    ) ?? { kind: "row", row, before: before ?? END }
  );
};

/**
 * Checks that each non-empty value applies to the element type.
 *
 * @param type - Type of the element the values are for
 * @param item - Values of the item
 * @returns Errors for the values that do not apply
 */
const checkValues = (type: string, item: Values): string[] =>
  [
    item.label !== "" && type !== "LABEL"
      ? `label applies only to LABEL, not ${type}`
      : undefined,
    item.elementId !== "" && !elementTypes.includes(type)
      ? `elementId applies only to LABEL, SPACER and HR, not ${type}`
      : undefined,
    item.width !== "" && type === "REFERENCE_TABLE"
      ? "width does not apply to REFERENCE_TABLE"
      : undefined,
    item.height !== "" && type !== "SPACER"
      ? `height applies only to SPACER, not ${type}`
      : undefined,
    item.innerHeight !== "" &&
    type !== "MULTI_LINE_TEXT" &&
    type !== "RICH_TEXT"
      ? `innerHeight applies only to MULTI_LINE_TEXT and RICH_TEXT, not ${type}`
      : undefined,
  ].filter((error) => error !== undefined);

const nonEmpty = (strings: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(strings).filter(([, value]) => value !== ""),
  );

const claimField = (plan: Plan, field: LayoutField, name: string) => {
  const claimedBy = plan.removedFields.get(field);
  if (claimedBy !== undefined) {
    return `the element is already removed or moved by ${claimedBy}`;
  }
  if (name.startsWith("removes") && plan.changes.has(field)) {
    return "the element is also changed by updates; do not change an element you remove";
  }
  plan.removedFields.set(field, name);
  return undefined;
};

const placeInNewRow = (
  plan: Plan,
  destination: Extract<FieldDestination, { kind: "newRow" }>,
  target: FieldTarget,
  field: FieldForParameter,
) => {
  const { toGroup, toRow, toType, toCode, toNewRow: name } = target;
  const newRow = plan.newRows.get(name);
  if (newRow === undefined) {
    const created: NewRow = {
      target: { toGroup, toRow, toType, toCode },
      fields: new Map([[target.toColumn, field]]),
    };
    plan.newRows.set(name, created);
    append(nested(plan.rowInserts, destination.group), destination.before, {
      kind: "new",
      newRow: created,
    });
    return undefined;
  }
  const first = newRow.target;
  if (
    first.toGroup !== toGroup ||
    first.toRow !== toRow ||
    first.toType !== toType ||
    first.toCode !== toCode
  ) {
    return `the new row "${name}" has another destination in another item; give the same toGroup, toRow, toType and toCode`;
  }
  if (newRow.fields.has(target.toColumn)) {
    return `toColumn ${target.toColumn} of the new row "${name}" is already used`;
  }
  newRow.fields.set(target.toColumn, field);
  return undefined;
};

const place = (
  plan: Plan,
  destination: FieldDestination,
  target: FieldTarget,
  field: FieldForParameter,
) => {
  if (destination.kind === "newRow") {
    return placeInNewRow(plan, destination, target, field);
  }
  append(nested(plan.fieldInserts, destination.row), destination.before, field);
  return undefined;
};

const withChanges = (plan: Plan, field: LayoutField): FieldForParameter => {
  const { label, elementId, ...size } = plan.changes.get(field) ?? {};
  return {
    ...field,
    ...(label === undefined ? {} : { label }),
    ...(elementId === undefined ? {} : { elementId }),
    ...(Object.keys(size).length === 0
      ? {}
      : { size: { ...("size" in field ? field.size : {}), ...size } }),
  };
};

type ItemErrors = string | string[] | undefined;

/**
 * Plans the items of one list, prefixing each error with the list name and the index of the item.
 *
 * @param plan - Plan to collect the errors in
 * @param list - Name of the list
 * @param items - Items of the list
 * @param planItem - Plans one item and returns its errors
 */
const planList = <T>(
  plan: Plan,
  list: string,
  items: T[],
  planItem: (item: T, name: string) => ItemErrors,
) =>
  items.forEach((item, index) => {
    const name = `${list}[${index}]`;
    const errors = [planItem(item, name) ?? []].flat();
    plan.errors.push(...errors.map((error) => `${name}: ${error}`));
  });

const planUpdate =
  (plan: Plan, layout: LayoutRow[]) =>
  (item: Update): ItemErrors => {
    const { label, elementId, width, height, innerHeight } = item;
    const changes = nonEmpty({ label, elementId, width, height, innerHeight });
    if (Object.keys(changes).length === 0) {
      return "nothing to change; set at least one of label, elementId, width, height and innerHeight";
    }
    const located = locateField(layout, item);
    if (typeof located === "string") {
      return located;
    }
    const errors = checkValues(located.field.type, item);
    if (errors.length > 0) {
      return errors;
    }
    plan.changes.set(located.field, {
      ...plan.changes.get(located.field),
      ...changes,
    });
    return undefined;
  };

const planRemove =
  (plan: Plan, layout: LayoutRow[]) =>
  (item: Remove, name: string): ItemErrors => {
    if (!elementTypes.includes(item.type)) {
      return "only LABEL, SPACER and HR elements can be removed here; delete fields with kintone-delete-form-fields";
    }
    const located = locateField(layout, item);
    return typeof located === "string"
      ? located
      : claimField(plan, located.field, name);
  };

const planRowMove =
  (plan: Plan, layout: LayoutRow[]) =>
  (item: RowMove, name: string): ItemErrors => {
    const row = locateRow(layout, item.group, item.row);
    if (typeof row === "string") {
      return row;
    }
    if (row.type !== item.type || codeOf(row) !== item.code) {
      return `the row at ${describePosition(item.group, item.row)} is ${row.type} "${codeOf(row)}", not ${item.type} "${item.code}"`;
    }
    if (row.type !== "ROW" && item.toGroup !== "") {
      return `a ${row.type} cannot be put inside a GROUP`;
    }
    const destination = locateRowDestination(layout, item);
    if (typeof destination === "string") {
      return destination;
    }
    const claimedBy = plan.movedRows.get(row);
    if (claimedBy !== undefined) {
      return `the row is already moved by ${claimedBy}`;
    }
    plan.movedRows.set(row, name);
    append(nested(plan.rowInserts, destination.group), destination.before, {
      kind: "moved",
      row,
    });
    return undefined;
  };

const planMove =
  (plan: Plan, layout: LayoutRow[]) =>
  (item: Move, name: string): ItemErrors => {
    const located = locateField(layout, item);
    if (typeof located === "string") {
      return located;
    }
    const destination = locateFieldDestination(layout, item);
    if (typeof destination === "string") {
      return destination;
    }
    const from = located.row;
    const to = destination.kind === "row" ? destination.row : undefined;
    if (from.type === "SUBTABLE" && to !== from) {
      return `elements in the SUBTABLE "${from.code}" can only be moved within it`;
    }
    if (to?.type === "SUBTABLE" && to !== from) {
      return `only elements of the SUBTABLE "${to.code}" can be put in it`;
    }
    return (
      claimField(plan, located.field, name) ??
      place(plan, destination, item, withChanges(plan, located.field))
    );
  };

const planAdd =
  (plan: Plan, layout: LayoutRow[]) =>
  (item: Add): ItemErrors => {
    if (!elementTypes.includes(item.type)) {
      return "only LABEL, SPACER and HR elements can be added here; add fields with kintone-add-form-fields and move them";
    }
    const errors = checkValues(item.type, item);
    if (errors.length > 0) {
      return errors;
    }
    const destination = locateFieldDestination(layout, item);
    if (typeof destination === "string") {
      return destination;
    }
    if (destination.kind === "row" && destination.row.type === "SUBTABLE") {
      return `a ${item.type} cannot be put in a SUBTABLE`;
    }
    const { type, label, elementId, width, height } = item;
    const size = nonEmpty({ width, height });
    return place(plan, destination, item, {
      type,
      ...nonEmpty({ label, elementId }),
      ...(Object.keys(size).length === 0 ? {} : { size }),
    });
  };

const checkNewRows = (plan: Plan) =>
  plan.newRows.forEach(({ fields }, name) => {
    const columns = [...fields.keys()].sort((a, b) => a - b);
    if (columns.some((column, index) => column !== index)) {
      plan.errors.push(
        `the new row "${name}" has toColumn ${columns.join(", ")}; number its elements 0, 1, 2, ... without gaps`,
      );
    }
  });

const buildFields = (plan: Plan, row: FieldRow): FieldForParameter[] => {
  const inserts = plan.fieldInserts.get(row);
  const fields: LayoutField[] = row.fields;
  return [
    ...fields.flatMap((field) => [
      ...(inserts?.get(field) ?? []),
      ...(plan.removedFields.has(field) ? [] : [withChanges(plan, field)]),
    ]),
    ...(inserts?.get(END) ?? []),
  ];
};

const buildInsert = (plan: Plan, insert: RowInsert): RowForParameter[] =>
  insert.kind === "moved"
    ? buildRow(plan, insert.row)
    : [
        {
          type: "ROW",
          fields: [...insert.newRow.fields.entries()]
            .sort(([a], [b]) => a - b)
            .map(([, field]) => field),
        },
      ];

/**
 * Builds a row to write back, or nothing for a ROW left with no elements.
 *
 * @param plan - Plan to apply
 * @param row - Row as read
 * @returns The row to write back, in an array that is empty when the row is dropped
 */
function buildRow(plan: Plan, row: LayoutRow): RowForParameter[] {
  if (row.type === "GROUP") {
    return [
      {
        type: "GROUP",
        code: row.code,
        layout: buildRows(plan, row.code, row.layout).filter(
          (inner): inner is InnerRowForParameter => inner.type === "ROW",
        ),
      },
    ];
  }
  const fields = buildFields(plan, row);
  if (row.type === "ROW" && fields.length === 0) {
    return [];
  }
  return [{ ...row, fields }];
}

/**
 * Builds the rows of the top level or of a GROUP to write back.
 *
 * @param plan - Plan to apply
 * @param group - Field code of the GROUP, or "" for the top level
 * @param rows - Rows as read
 * @returns The rows to write back
 */
function buildRows(
  plan: Plan,
  group: string,
  rows: LayoutRow[],
): RowForParameter[] {
  const inserts = plan.rowInserts.get(group);
  const insertsBefore = (before: Before<LayoutRow>) =>
    (inserts?.get(before) ?? []).flatMap((insert) => buildInsert(plan, insert));
  return [
    ...rows.flatMap((row) => [
      ...insertsBefore(row),
      ...(plan.movedRows.has(row) ? [] : buildRow(plan, row)),
    ]),
    ...insertsBefore(END),
  ];
}

const elementIdsOf = (layout: RowForParameter[]): unknown[] =>
  layout.flatMap((row) =>
    (row.type === "GROUP" ? row.layout : [row]).flatMap((inner) =>
      inner.fields.map((field) => field.elementId),
    ),
  );

const checkElementIds = (
  layout: RowForParameter[],
  items: Record<"updates" | "adds", Values[]>,
): string[] => {
  const ids = elementIdsOf(layout).filter(
    (id) => id !== "" && id !== undefined,
  );
  const duplicated = new Set(
    ids.filter((id, index) => ids.indexOf(id) !== index),
  );
  return Object.entries(items).flatMap(([list, entries]) =>
    entries.flatMap(({ elementId }, index) =>
      duplicated.has(elementId)
        ? [
            `${list}[${index}]: elementId "${elementId}" is used by another element`,
          ]
        : [],
    ),
  );
};

const callback: KintoneToolCallback<typeof inputSchema> = async (
  {
    app,
    revision,
    updates = [],
    adds = [],
    removes = [],
    moves = [],
    rowMoves = [],
  },
  { client },
) => {
  const structural =
    adds.length + removes.length + moves.length + rowMoves.length;
  if (structural + updates.length === 0) {
    throw new Error(
      "Nothing to change. Give at least one item in updates, adds, removes, moves or rowMoves.",
    );
  }
  if (structural > 0 && revision === "-1") {
    throw new Error(
      'Revision "-1" is accepted only when the call has nothing but updates. ' +
        "Pass the revision returned by kintone-get-form-layout with preview: true.",
    );
  }

  const current = await client.app.getFormLayout({ app, preview: true });
  if (revision !== "-1" && revision !== current.revision) {
    throw new Error(
      `Revision ${revision} does not match the current revision ${current.revision} of the preview layout. ` +
        "Read the layout again with kintone-get-form-layout with preview: true, and point at the elements in that result.",
    );
  }

  const plan: Plan = {
    errors: [],
    changes: new Map(),
    removedFields: new Map(),
    movedRows: new Map(),
    fieldInserts: new Map(),
    rowInserts: new Map(),
    newRows: new Map(),
  };
  planList(plan, "updates", updates, planUpdate(plan, current.layout));
  planList(plan, "removes", removes, planRemove(plan, current.layout));
  planList(plan, "rowMoves", rowMoves, planRowMove(plan, current.layout));
  planList(plan, "moves", moves, planMove(plan, current.layout));
  planList(plan, "adds", adds, planAdd(plan, current.layout));
  checkNewRows(plan);
  const layout = buildRows(plan, "", current.layout);
  const errors = [
    ...plan.errors,
    ...(plan.errors.length === 0
      ? checkElementIds(layout, { updates, adds })
      : []),
  ];
  if (errors.length > 0) {
    throw new Error(
      `Nothing was changed because of the following errors:\n${errors.join("\n")}`,
    );
  }

  const response = await client.app.updateFormLayout({
    app,
    layout,
    revision: current.revision,
  });

  const result = {
    revision: response.revision,
  };

  return {
    structuredContent: result,
    content: [
      {
        type: "text",
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
};

export const patchFormLayout = createTool(toolName, toolConfig, callback);
