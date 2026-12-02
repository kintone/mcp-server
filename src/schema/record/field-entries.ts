import { z } from "zod";
import type { KintoneRestAPIClient } from "@kintone/rest-api-client";
import { withoutAdvertisedRequired } from "../without-advertised-required.js";

type RecordForParameter = Parameters<
  KintoneRestAPIClient["record"]["addRecords"]
>[0]["records"][number];

// Some MCP clients turn arrays into tables whose columns take one type, drop
// keys that hold an empty array, and stop when the items of an array differ.
// So the lists sit at the top level, every item has only string values, nothing
// is an array inside an array, and an empty or missing list means the same.

type ValueRule =
  | {
      readonly values: "one";
      readonly toValue: (value: string) => unknown;
      readonly empty: { readonly value: unknown } | undefined;
    }
  | {
      readonly values: "many";
      readonly toValue: (values: readonly string[]) => unknown;
      readonly empty: { readonly value: unknown };
    };

const asIs = (value: string) => value;

// Empty values follow the kintone REST API: every single-value field takes
// null, and RADIO_BUTTON and the fields kintone sets itself cannot be emptied.
// https://kintone.dev/en/docs/kintone/overview/field-types/#empty-value-requests
const valueRules = {
  text: { values: "one", toValue: asIs, empty: { value: null } },
  radio: { values: "one", toValue: asIs, empty: undefined },
  systemTime: { values: "one", toValue: asIs, empty: undefined },
  systemUser: {
    values: "one",
    toValue: (code) => ({ code }),
    empty: undefined,
  },
  options: {
    values: "many",
    toValue: (options) => options,
    empty: { value: [] },
  },
  entities: {
    values: "many",
    toValue: (codes) => codes.map((code) => ({ code })),
    empty: { value: [] },
  },
} as const satisfies Record<string, ValueRule>;

const cellTypeRules = {
  SINGLE_LINE_TEXT: valueRules.text,
  MULTI_LINE_TEXT: valueRules.text,
  RICH_TEXT: valueRules.text,
  LINK: valueRules.text,
  NUMBER: valueRules.text,
  DATE: valueRules.text,
  TIME: valueRules.text,
  DATETIME: valueRules.text,
  DROP_DOWN: valueRules.text,
  RADIO_BUTTON: valueRules.radio,
  CHECK_BOX: valueRules.options,
  MULTI_SELECT: valueRules.options,
  USER_SELECT: valueRules.entities,
  ORGANIZATION_SELECT: valueRules.entities,
  GROUP_SELECT: valueRules.entities,
} as const satisfies Record<string, ValueRule>;

const fieldTypeRules = {
  ...cellTypeRules,
  CREATED_TIME: valueRules.systemTime,
  UPDATED_TIME: valueRules.systemTime,
  CREATOR: valueRules.systemUser,
  MODIFIER: valueRules.systemUser,
} as const satisfies Record<string, ValueRule>;

const subtableType = "SUBTABLE";

type FieldType = keyof typeof fieldTypeRules;

const isFieldType = (type: string): type is FieldType =>
  Object.hasOwn(fieldTypeRules, type);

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

const listFormat = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * An item of a list that rejects keys it does not have, so a misspelled key or
 * a value in another shape is not dropped without a word.
 *
 * @param list - The name of the list, used in the message
 * @param shape - The keys of the item
 * @param hint - What to do instead, added to the message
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

const fieldItemSchema = itemSchema("fields", {
    record: recordKeySchema,
    fieldCode: fieldCodeSchema,
    type: typeSchema([...Object.keys(fieldTypeRules), subtableType]),
    value: valueSchema,
}).superRefine((item, ctx) => {
  report(ctx, [
    ...requireText(item, ["record", "fieldCode"]),
    ...valueIssues(item.type, item.value),
  ]);
});

const rowItemSchema = itemSchema("rows", {
    record: recordKeySchema,
    table: tableSchema,
    row: rowNameSchema,
}).superRefine((item, ctx) => {
  report(ctx, [
    ...requireText(item, ["record", "table", "row"]),
    ...rowNameIssues(item.row),
  ]);
});

const cellItemSchema = itemSchema("tableCells", {
    record: recordKeySchema,
    table: tableSchema,
    row: rowNameSchema,
    fieldCode: fieldCodeSchema,
    type: typeSchema(Object.keys(cellTypeRules)),
    value: valueSchema,
}).superRefine((item, ctx) => {
  report(ctx, [
    ...requireText(item, ["record", "table", "row", "fieldCode"]),
    ...rowNameIssues(item.row),
    ...valueIssues(item.type, item.value),
  ]);
});

interface ValueItem {
  readonly record: string;
  readonly fieldCode: string;
  readonly type: string;
  readonly value: string;
}

interface RowItem {
  readonly record: string;
  readonly table: string;
  readonly row: string;
}

type CellItem = ValueItem & RowItem;

type NonEmpty<T> = readonly [T, ...T[]];

const groupBy = <T>(
  items: readonly T[],
  groupKey: (item: T) => string,
): ReadonlyMap<string, NonEmpty<T>> =>
  items.reduce((groups, item) => {
    const key = groupKey(item);
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [item]);
    } else {
      group.push(item);
    }
    return groups;
  }, new Map<string, [T, ...T[]]>());

const keyOf = (...parts: readonly string[]) => JSON.stringify(parts);

const hasManyValues = (type: string) =>
  isFieldType(type) && fieldTypeRules[type].values === "many";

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

interface RecordLists {
  readonly records: ReadonlyArray<{ readonly record: string }>;
  readonly fields?: readonly ValueItem[] | undefined;
  readonly rows?: readonly RowItem[] | undefined;
  readonly tableCells?: readonly CellItem[] | undefined;
}

interface Located<T> {
  readonly item: T;
  readonly at: string;
}

const locate = <T>(name: string, items: readonly T[] = []): Array<Located<T>> =>
  items.map((item, index) => ({ item, at: `${name}[${index}]` }));

const listIssues = ({
  records,
  fields = [],
  rows = [],
  tableCells,
}: RecordLists): string[] => {
  const known = new Set(records.map(({ record }) => record));
  const listedRows = new Set(
    rows.map(({ record, table, row }) => keyOf(record, table, row)),
  );
  // A SUBTABLE given in fields, whatever its type, would be overwritten by its
  // rows, so the two cannot be mixed.
  const inFields = new Set(
    fields.map(({ record, fieldCode }) => keyOf(record, fieldCode)),
  );
  const tableItems = [
    ...locate("rows", rows),
    ...locate("tableCells", tableCells),
  ];
  return [
    ...[...locate("fields", fields), ...tableItems]
      .filter(({ item }) => !known.has(item.record))
      .map(({ item, at }) => `${at}.record "${item.record}" is not in records`),
    ...locate("tableCells", tableCells)
      .filter(
        ({ item: { record, table, row } }) =>
          !listedRows.has(keyOf(record, table, row)),
      )
      .map(
        ({ item: { table, row }, at }) =>
          `${at}.row "${row}" of "${table}" is not in rows. List every new row in rows`,
      ),
    ...tableItems
      .filter(({ item: { record, table } }) =>
        inFields.has(keyOf(record, table)),
      )
      .map(
        ({ item: { table }, at }) =>
          `${at}.table "${table}" is also given in fields. Give a SUBTABLE either in fields as { type: "SUBTABLE", value: "" }, which leaves it with no rows, or in rows and tableCells`,
      ),
  ];
};

const toFieldValue = ([first, ...rest]: NonEmpty<ValueItem>): unknown => {
  if (first.type === subtableType) {
    return [];
  }
  if (!isFieldType(first.type)) {
    throw new Error(`Unknown field type ${first.type}`);
  }
  const rule: ValueRule = fieldTypeRules[first.type];
  if (first.value === "") {
    if (rule.empty === undefined) {
      throw new Error(`${first.type} cannot be emptied`);
    }
    return rule.empty.value;
  }
  return rule.values === "one"
    ? rule.toValue(first.value)
    : rule.toValue([first, ...rest].map(({ value }) => value));
};

const toFieldValues = (items: readonly ValueItem[]): RecordForParameter =>
  Object.fromEntries(
    [...groupBy(items, ({ fieldCode }) => fieldCode)].map(
      ([fieldCode, group]) => [fieldCode, { value: toFieldValue(group) }],
    ),
  );

/**
 * Checks how the lists point at each other and converts them into one record
 * to add for each item of `records`, in the shape the kintone REST API takes.
 * SUBTABLE rows keep the order of `rows`.
 *
 * @param lists - `records` and the lists validated by `addRecordListsShape`
 * @returns The records keyed by field code, in the order of `records`
 * @throws Error listing every problem when an item points at a record or row
 *   that is not listed, or a SUBTABLE is given both in fields and in rows or tableCells
 */
export const toAddRecords = (lists: RecordLists): RecordForParameter[] => {
  const issues = listIssues(lists);
  if (issues.length > 0) {
    throw new Error(issues.join("\n"));
  }
  const { records, fields = [], rows = [], tableCells = [] } = lists;
  const fieldsByRecord = groupBy(fields, ({ record }) => record);
  const rowsByRecord = groupBy(rows, ({ record }) => record);
  const cellsByRow = groupBy(tableCells, ({ record, table, row }) =>
    keyOf(record, table, row),
  );
  return records.map(({ record }) => ({
    ...toFieldValues(fieldsByRecord.get(record) ?? []),
    ...Object.fromEntries(
      [...groupBy(rowsByRecord.get(record) ?? [], ({ table }) => table)].map(
        ([table, rowsOfTable]) => [
          table,
          {
            value: rowsOfTable.map(({ row }) => ({
              value: toFieldValues(
                cellsByRow.get(keyOf(record, table, row)) ?? [],
              ),
            })),
          },
        ],
      ),
    ),
  }));
};
