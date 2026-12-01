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
import type { FieldValue, NonEmpty } from "./field-values.js";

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

const recordKeySchema = requiredString(
  'Pass the name of the record as given in records, such as "1"',
).describe("The record the item belongs to, as named in records");
const fieldCodeSchema = requiredString("Pass the field code").describe(
  "Field code",
);
const valueSchema = requiredString(
  'Pass one value, or "" to leave the field empty',
).describe(
  'One value: text, a number as a numeric string (e.g. "123.45"), DATE as "YYYY-MM-DD", TIME as "HH:mm", DATETIME, CREATED_TIME, and UPDATED_TIME as ISO 8601 (e.g. "2025-01-01T13:30:00Z"), one option, or one user login name, organization code, or group code. "" empties the field',
);
const tableSchema = requiredString(
  "Pass the field code of the SUBTABLE",
).describe("Field code of the SUBTABLE");
const rowNameSchema = requiredString(
  'Pass a name for the row, such as "n1", the same in rows and tableCells',
).describe('A name for the row, such as "n1", as given in rows');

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

// A number is kept for the ID of an existing row, so a new row takes a name.
const rowNameIssues = (row: string): ItemIssue[] =>
  /^\d+$/.test(row)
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

const fieldItemSchema = withoutAdvertisedRequired(
  z.object({
    record: recordKeySchema,
    fieldCode: fieldCodeSchema,
    type: typeSchema([...Object.keys(fieldTypeRules), subtableType]),
    value: valueSchema,
  }),
).superRefine((item, ctx) => {
  report(ctx, [
    ...requireText(item, ["record", "fieldCode"]),
    ...valueIssues(item.type, item.value),
  ]);
});

const rowItemSchema = withoutAdvertisedRequired(
  z.object({
    record: recordKeySchema,
    table: tableSchema,
    row: rowNameSchema,
  }),
).superRefine((item, ctx) => {
  report(ctx, [
    ...requireText(item, ["record", "table", "row"]),
    ...rowNameIssues(item.row),
  ]);
});

const cellItemSchema = withoutAdvertisedRequired(
  z.object({
    record: recordKeySchema,
    table: tableSchema,
    row: rowNameSchema,
    fieldCode: fieldCodeSchema,
    type: typeSchema(Object.keys(cellTypeRules)),
    value: valueSchema,
  }),
).superRefine((item, ctx) => {
  report(ctx, [
    ...requireText(item, ["record", "table", "row", "fieldCode"]),
    ...rowNameIssues(item.row),
    ...valueIssues(item.type, item.value),
  ]);
});

export interface ValueItem extends FieldValue {
  readonly record: string;
}

export interface RowItem {
  readonly record: string;
  readonly table: string;
  readonly row: string;
}

export type CellItem = ValueItem & RowItem;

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
  return [first, ...rest].some(({ value }) => value === "")
    ? `Field "${first.fieldCode}" is both emptied and given a value`
    : undefined;
};

const reportValueGroups = <T extends ValueItem>(
  items: readonly T[],
  groupKey: (item: T) => string,
  ctx: z.RefinementCtx,
) => {
  [...groupBy(items, groupKey).values()].forEach((group) => {
    const message = valueGroupIssue(group);
    if (message !== undefined) {
      ctx.addIssue({
        code: "custom",
        message,
        path: [items.indexOf(group[0]), "fieldCode"],
      });
    }
  });
};

const reportRepeatedRows = (
  items: readonly RowItem[],
  ctx: z.RefinementCtx,
) => {
  items.forEach(({ record, table, row }, index) => {
    const repeated = items
      .slice(0, index)
      .some(
        (other) =>
          other.record === record && other.table === table && other.row === row,
      );
    if (repeated) {
      ctx.addIssue({
        code: "custom",
        message: `Row "${row}" of "${table}" is given more than once`,
        path: [index, "row"],
      });
    }
  });
};

/**
 * The optional lists that carry the values of the records to add: `fields`
 * outside SUBTABLEs, and `rows` and `tableCells` for SUBTABLEs. Each item
 * points at a record by the name given in `records`.
 */
export const addRecordListsShape = {
  fields: z
    .array(fieldItemSchema)
    .superRefine((items, ctx) => {
      reportValueGroups(
        items,
        ({ record, fieldCode }) => keyOf(record, fieldCode),
        ctx,
      );
    })
    .optional()
    .describe(
      'Field values outside SUBTABLEs, one item for each value: { record, fieldCode, type, value }. For CHECK_BOX, MULTI_SELECT, USER_SELECT, ORGANIZATION_SELECT, and GROUP_SELECT, give one item for each selected value. value "" leaves the field empty (RADIO_BUTTON, CREATOR, MODIFIER, CREATED_TIME, and UPDATED_TIME cannot be emptied). Leave the list out when there are none',
    ),
  rows: z
    .array(rowItemSchema)
    .superRefine(reportRepeatedRows)
    .optional()
    .describe(
      'SUBTABLE rows in order: { record, table, row }, where row is a name such as "n1". Every row that has cells in tableCells must be listed. Leave the list out when there are no rows',
    ),
  tableCells: z
    .array(cellItemSchema)
    .superRefine((items, ctx) => {
      reportValueGroups(
        items,
        ({ record, table, row, fieldCode }) =>
          keyOf(record, table, row, fieldCode),
        ctx,
      );
    })
    .optional()
    .describe(
      "Cell values of SUBTABLE rows, one item for each value: { record, table, row, fieldCode, type, value }, with the row as named in rows. Values work as in fields. Leave the list out when there are none",
    ),
};
