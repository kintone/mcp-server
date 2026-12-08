import { z } from "zod";
import { withoutAdvertisedRequired } from "../without-advertised-required.js";
import {
  cellTypeRules,
  fieldTypeRules,
  groupBy,
  hasManyValues,
  isFieldType,
  subtableType,
} from "./field-values.js";
import type { NonEmpty } from "./field-values.js";

/** The record tool that receives the lists. */
export type RecordTool = "add" | "update";

// Some MCP clients turn arrays into tables whose columns take one type, drop
// keys that hold an empty array, and stop when the items of an array differ.
// So the lists sit at the top level, every item has only string values, nothing
// is an array inside an array, and an empty or missing list means the same.

// The advertised schema leaves the keys optional, so a missing key is caught
// after the call is sent. The message says what to send instead.
const requiredString = (whenMissing: string) =>
  z.string({
    error: (issue) =>
      issue.input === undefined ? `Required. ${whenMissing}` : undefined,
  });

// A caller can give CREATED_TIME, UPDATED_TIME, CREATOR, and MODIFIER only when
// a record is added.
const fieldTypesOf = {
  add: [...Object.keys(fieldTypeRules), subtableType],
  update: [...Object.keys(cellTypeRules), subtableType],
} as const satisfies Record<RecordTool, readonly string[]>;

// A number is kept for the ID of an existing row, so a new row takes a name.
export const isRowId = (row: string) => /^\d+$/.test(row);

const recordKeySchemaOf = {
  add: requiredString(
    'Pass the name of the record as given in records, such as "1"',
  ).describe("The record the item belongs to, as named in records"),
  update: requiredString(
    'Pass the record ID as given in records, such as "1"',
  ).describe("The record the item belongs to: its record ID, as in records"),
} as const satisfies Record<RecordTool, z.ZodString>;
const fieldCodeSchema = requiredString("Pass the field code").describe(
  "Field code",
);
const valueSchema = requiredString(
  'Pass one value, or "" to leave the field empty',
).describe(
  'One value: text, a number as a numeric string (e.g. "123.45"), DATE as "YYYY-MM-DD", TIME as "HH:mm", DATETIME as ISO 8601 (e.g. "2025-01-01T13:30:00Z"), one option, or one user login name, organization code, or group code. "" empties the field',
);
const tableSchema = requiredString(
  "Pass the field code of the SUBTABLE",
).describe("Field code of the SUBTABLE");
const rowNameSchema = requiredString(
  'Pass a name for the row, such as "n1", the same in rows and tableCells',
).describe('A name for the row, such as "n1", as given in rows');

const listFormat = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * An item of a list that rejects keys it does not have, so a misspelled key or
 * a value in another shape is not dropped without a word.
 *
 * @param list - The name of the list, used in the message
 * @param shape - The keys of the item
 * @param hint - What to do instead, added to the message
 * @returns A strict schema of the item that does not advertise its keys as required
 */
export const itemSchema = <Shape extends z.ZodRawShape>(
  list: string,
  shape: Shape,
  hint?: string,
) =>
  withoutAdvertisedRequired(
    z.strictObject(shape, {
      error: (issue) =>
        issue.code === "unrecognized_keys"
          ? [
              `Unknown key${issue.keys.length > 1 ? "s" : ""} ${listFormat.format(issue.keys.map((key) => `"${key}"`))}`,
              `An item of ${list} takes only ${listFormat.format(Object.keys(shape))}`,
              ...(hint === undefined ? [] : [hint]),
            ].join(". ")
          : undefined,
    }),
  );

interface ItemIssue {
  readonly path: ReadonlyArray<string | number>;
  readonly message: string;
}

const report = (ctx: z.RefinementCtx, issues: readonly ItemIssue[]) => {
  issues.forEach(({ path, message }) => {
    ctx.addIssue({ code: "custom", message, path: [...path] });
  });
};

const requireText = <T extends Readonly<Record<K, string>>, K extends string>(
  item: T,
  keys: readonly K[],
): ItemIssue[] =>
  keys
    .filter((key) => item[key] === "")
    .map((key) => ({ path: [key], message: `${key} must not be ""` }));

const valueIssues = (type: string, value: string): ItemIssue[] => {
  if (type === subtableType) {
    return value === ""
      ? []
      : [
          {
            path: ["value"],
            message:
              'value must be "" for a SUBTABLE, which removes every row. Give rows and cells in rows and tableCells',
          },
        ];
  }
  return isFieldType(type) &&
    value === "" &&
    fieldTypeRules[type].empty === undefined
    ? [{ path: ["value"], message: `${type} cannot be emptied` }]
    : [];
};

const rowNameIssues = (row: string): ItemIssue[] =>
  isRowId(row)
    ? [
        {
          path: ["row"],
          message:
            'row must be a name for a new row such as "n1", not a number',
        },
      ]
    : [];

const typeSchema = (types: readonly string[]) =>
  z
    .enum(types, {
      error: (issue) =>
        issue.input === undefined
          ? 'Required. Pass the field type as returned by kintone-get-form-fields, such as "SINGLE_LINE_TEXT"'
          : `type must be one of ${types.join(", ")}`,
    })
    .describe("Field type as returned by kintone-get-form-fields");

const rowIdIssues = (row: string): ItemIssue[] =>
  isRowId(row)
    ? []
    : [
        {
          path: ["row"],
          message: "row must be a row ID (numeric value as string)",
        },
      ];

const fieldItemSchema = (tool: RecordTool) =>
  itemSchema("fields", {
    record: recordKeySchemaOf[tool],
    fieldCode: fieldCodeSchema,
    type: typeSchema(fieldTypesOf[tool]),
    value: valueSchema,
  }).superRefine((item, ctx) => {
    report(ctx, [
      ...requireText(item, ["record", "fieldCode"]),
      ...valueIssues(item.type, item.value),
    ]);
  });

const rowItemSchema = (tool: RecordTool) =>
  itemSchema("rows", {
    record: recordKeySchemaOf[tool],
    table: tableSchema,
    row: rowNameSchema,
  }).superRefine((item, ctx) => {
    report(ctx, [
      ...requireText(item, ["record", "table", "row"]),
      ...rowNameIssues(item.row),
    ]);
  });

const deletedRowItemSchema = itemSchema("deleteRows", {
  record: recordKeySchemaOf.update,
  table: tableSchema,
  row: requiredString("Pass the row ID from kintone-get-records").describe(
    "The row ID (numeric value as string) from kintone-get-records",
  ),
}).superRefine((item, ctx) => {
  report(ctx, [
    ...requireText(item, ["record", "table"]),
    ...rowIdIssues(item.row),
  ]);
});

const cellTypes = Object.keys(cellTypeRules);

const cellRowSchemaOf = {
  add: rowNameSchema,
  update: requiredString(
    "Pass the row ID from kintone-get-records, or the name of a new row as given in rows",
  ).describe(
    "The row ID (numeric value as string) from kintone-get-records for an existing row, or the name of a new row as given in rows",
  ),
} as const satisfies Record<RecordTool, z.ZodString>;

const cellItemSchema = (tool: RecordTool) =>
  itemSchema("tableCells", {
    record: recordKeySchemaOf[tool],
    table: tableSchema,
    row: cellRowSchemaOf[tool],
    fieldCode: fieldCodeSchema,
    type: typeSchema(cellTypes),
    value: valueSchema,
  }).superRefine((item, ctx) => {
    report(ctx, [
      ...requireText(item, ["record", "table", "row", "fieldCode"]),
      // In an update, a number points at an existing row.
      ...(tool === "add" ? rowNameIssues(item.row) : []),
      ...valueIssues(item.type, item.value),
    ]);
  });

export type ValueItem = z.infer<ReturnType<typeof fieldItemSchema>>;
export type RowItem = z.infer<ReturnType<typeof rowItemSchema>>;
export type CellItem = z.infer<ReturnType<typeof cellItemSchema>>;

export const keyOf = (...parts: readonly string[]) => JSON.stringify(parts);

// The items of one field have one type, and only a multi-value field that is
// not emptied takes more than one item.
const valueGroupIssue = ([first, ...rest]: NonEmpty<ValueItem>):
  | string
  | undefined => {
  if (rest.length === 0) {
    return undefined;
  }
  if (rest.some(({ type }) => type !== first.type)) {
    return `Field "${first.fieldCode}" is given with different types`;
  }
  if (!hasManyValues(first.type)) {
    return `Field "${first.fieldCode}" takes one value but is given more than once`;
  }
  const emptied = [first, ...rest].filter(({ value }) => value === "").length;
  if (emptied === rest.length + 1) {
    return `Field "${first.fieldCode}" is emptied more than once`;
  }
  return emptied > 0
    ? `Field "${first.fieldCode}" is both emptied and given a value`
    : undefined;
};

const reportValueGroups = <T extends ValueItem>(
  items: readonly T[],
  groupKey: (item: T) => string,
  ctx: z.RefinementCtx,
) => {
  groupBy(
    items.map((item, index) => ({ item, index })),
    ({ item }) => groupKey(item),
  ).forEach(([first, ...rest]) => {
    const message = valueGroupIssue([
      first.item,
      ...rest.map(({ item }) => item),
    ]);
    if (message !== undefined) {
      ctx.addIssue({
        code: "custom",
        message,
        path: [first.index, "fieldCode"],
      });
    }
  });
};

const reportRepeatedRows = (
  items: readonly RowItem[],
  ctx: z.RefinementCtx,
) => {
  const seen = new Set<string>();
  items.forEach(({ record, table, row }, index) => {
    const key = keyOf(record, table, row);
    if (!seen.has(key)) {
      seen.add(key);
    } else {
      ctx.addIssue({
        code: "custom",
        message: `Row "${row}" of "${table}" is given more than once`,
        path: [index, "row"],
      });
    }
  });
};

const descriptionsOf = {
  add: {
    fields:
      'Field values outside SUBTABLEs, one item for each value: { record, fieldCode, type, value }. For CHECK_BOX, MULTI_SELECT, USER_SELECT, ORGANIZATION_SELECT, and GROUP_SELECT, give one item for each selected value. CREATED_TIME and UPDATED_TIME take ISO 8601, as DATETIME does. value "" leaves the field empty (RADIO_BUTTON, CREATOR, MODIFIER, CREATED_TIME, and UPDATED_TIME cannot be emptied). Leave the list out when there are none',
    rows: 'SUBTABLE rows in order: { record, table, row }, where row is a name such as "n1". Every row that has cells in tableCells must be listed. Leave the list out when there are no rows',
    tableCells:
      "Cell values of SUBTABLE rows, one item for each value: { record, table, row, fieldCode, type, value }, with the row as named in rows. Values work as in fields. Leave the list out when there are none",
  },
  update: {
    fields:
      'Field values outside SUBTABLEs, one item for each value: { record, fieldCode, type, value }. For CHECK_BOX, MULTI_SELECT, USER_SELECT, ORGANIZATION_SELECT, and GROUP_SELECT, give one item for each selected value; the values replace the current ones. value "" empties the field (RADIO_BUTTON cannot be emptied). { type: "SUBTABLE", value: "" } removes every row of a SUBTABLE. Leave the list out when there are none',
    rows: 'New SUBTABLE rows to add after the existing rows, in order: { record, table, row }, where row is a name such as "n1". Leave the list out when there are none',
    tableCells:
      "Cell values of SUBTABLE rows, one item for each value: { record, table, row, fieldCode, type, value }. Values work as in fields. Cells and rows you leave out keep their values. Leave the list out when there are none",
  },
} as const satisfies Record<
  RecordTool,
  Readonly<Record<"fields" | "rows" | "tableCells", string>>
>;

const fieldsSchema = (tool: RecordTool) =>
  z
    .array(fieldItemSchema(tool))
    .superRefine((items, ctx) => {
      reportValueGroups(
        items,
        ({ record, fieldCode }) => keyOf(record, fieldCode),
        ctx,
      );
    })
    .optional()
    .describe(descriptionsOf[tool].fields);

const rowsSchema = (tool: RecordTool) =>
  z
    .array(rowItemSchema(tool))
    .superRefine(reportRepeatedRows)
    .optional()
    .describe(descriptionsOf[tool].rows);

const tableCellsSchema = (tool: RecordTool) =>
  z
    .array(cellItemSchema(tool))
    .superRefine((items, ctx) => {
      reportValueGroups(
        items,
        ({ record, table, row, fieldCode }) =>
          keyOf(record, table, row, fieldCode),
        ctx,
      );
    })
    .optional()
    .describe(descriptionsOf[tool].tableCells);

/**
 * The optional lists that carry the values of the records to add: `fields`
 * outside SUBTABLEs, and `rows` and `tableCells` for SUBTABLEs. Each item
 * points at a record by the name given in `records`.
 */
export const addRecordListsShape = {
  fields: fieldsSchema("add"),
  rows: rowsSchema("add"),
  tableCells: tableCellsSchema("add"),
};

/**
 * The optional lists that carry the values to change: `fields` outside
 * SUBTABLEs, and `rows`, `tableCells`, and `deleteRows` for SUBTABLEs. Each
 * item points at a record by the record ID given in `records`.
 */
export const updateRecordListsShape = {
  fields: fieldsSchema("update"),
  rows: rowsSchema("update"),
  tableCells: tableCellsSchema("update"),
  deleteRows: z
    .array(deletedRowItemSchema)
    .superRefine(reportRepeatedRows)
    .optional()
    .describe(
      "Existing SUBTABLE rows to delete: { record, table, row }, where row is the row ID from kintone-get-records. Rows not listed here are kept. Leave the list out when there are none",
    ),
};
