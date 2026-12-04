import type { KintoneFormLayout } from "@kintone/rest-api-client";
import type {
  Move,
  Remove,
  RowMove,
} from "../../../../schema/app/patch-form-layout.js";

export type LayoutRow = KintoneFormLayout.OneOf;
export type FieldRow = Exclude<LayoutRow, { type: "GROUP" }>;
type GroupRow = Extract<LayoutRow, { type: "GROUP" }>;
// LABEL and HR elements also carry elementId, which the client's types omit.
export type LayoutField = FieldRow["fields"][number] & { elementId?: string };

export const END = "end";

export type Before<T> = T | typeof END;
export type RowTarget = Pick<
  RowMove,
  "toGroup" | "toRow" | "toType" | "toCode"
>;
export type FieldTarget = Pick<
  Move,
  "toGroup" | "toRow" | "toColumn" | "toNewRow" | "toType" | "toCode"
>;

export type FieldDestination =
  | { kind: "row"; row: FieldRow; before: Before<LayoutField> }
  | { kind: "newRow"; group: string; before: Before<LayoutRow> };

export const describePosition = (
  group: string,
  row: number,
  column?: number,
) => {
  const where =
    column === undefined ? `row ${row}` : `row ${row}, column ${column}`;
  return group === "" ? where : `${where} of GROUP "${group}"`;
};

export const codeOf = (item: LayoutRow | LayoutField) =>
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

export const locateRow = (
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

export const locateField = (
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

export const locateRowDestination = (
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

export const locateFieldDestination = (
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
