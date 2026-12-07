import type { Values } from "../../../../schema/app/patch-form-layout.js";
import { END } from "./locate.js";
import type { Before, FieldRow, LayoutField, LayoutRow } from "./locate.js";
import { withChanges } from "./plan.js";
import type {
  FieldForParameter,
  InnerRowForParameter,
  Plan,
  RowForParameter,
  RowInsert,
} from "./plan.js";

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
export function buildRows(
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

export const checkElementIds = (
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
