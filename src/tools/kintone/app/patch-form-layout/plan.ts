import type { KintoneRestAPIClient } from "@kintone/rest-api-client";
import type {
  Add,
  Move,
  Remove,
  RowMove,
  Update,
  Values,
} from "../../../../schema/app/patch-form-layout.js";
import {
  codeOf,
  describePosition,
  locateField,
  locateFieldDestination,
  locateRow,
  locateRowDestination,
} from "./locate.js";
import type {
  Before,
  FieldDestination,
  FieldRow,
  FieldTarget,
  LayoutField,
  LayoutRow,
  RowTarget,
} from "./locate.js";

type LayoutForParameter = Parameters<
  KintoneRestAPIClient["app"]["updateFormLayout"]
>[0]["layout"];
export type RowForParameter = LayoutForParameter[number];
export type InnerRowForParameter = Extract<RowForParameter, { type: "ROW" }>;
export type FieldForParameter = InnerRowForParameter["fields"][number];

const elementTypes = ["LABEL", "SPACER", "HR"];
const sizeKeys = ["width", "height", "innerHeight"] as const;

interface NewRow {
  readonly target: RowTarget;
  readonly fields: Map<number, FieldForParameter>;
}

export type RowInsert =
  | { kind: "moved"; row: LayoutRow }
  | { kind: "new"; newRow: NewRow };

/**
 * What the items of a call do to the layout as read, keyed by the elements and rows they point at.
 */
export interface Plan {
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

/**
 * Checks that each size is "" or a positive integer, and that each non-empty value applies to the element type.
 *
 * @param type - Type of the element the values are for
 * @param item - Values of the item
 * @returns Errors for the values that do not apply
 */
const checkValues = (type: string, item: Values): string[] =>
  [
    ...sizeKeys.map((key) =>
      item[key] === "" || /^[1-9][0-9]*$/.test(item[key])
        ? undefined
        : `${key} must be "" or a positive integer as string, not "${item[key]}"`,
    ),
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

export const withChanges = (
  plan: Plan,
  field: LayoutField,
): FieldForParameter => {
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
export const planList = <T>(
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

export const planUpdate =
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

export const planRemove =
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

export const planRowMove =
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

export const planMove =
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

export const planAdd =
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

export const checkNewRows = (plan: Plan) =>
  plan.newRows.forEach(({ fields }, name) => {
    const columns = [...fields.keys()].sort((a, b) => a - b);
    if (columns.some((column, index) => column !== index)) {
      plan.errors.push(
        `the new row "${name}" has toColumn ${columns.join(", ")}; number its elements 0, 1, 2, ... without gaps`,
      );
    }
  });
