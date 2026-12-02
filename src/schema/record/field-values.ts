import type { KintoneRestAPIClient } from "@kintone/rest-api-client";

export type RecordForParameter = Parameters<
  KintoneRestAPIClient["record"]["addRecords"]
>[0]["records"][number];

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

export const cellTypeRules = {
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

export const fieldTypeRules = {
  ...cellTypeRules,
  CREATED_TIME: valueRules.systemTime,
  UPDATED_TIME: valueRules.systemTime,
  CREATOR: valueRules.systemUser,
  MODIFIER: valueRules.systemUser,
} as const satisfies Record<string, ValueRule>;

export const subtableType = "SUBTABLE";

type FieldType = keyof typeof fieldTypeRules;

export const isFieldType = (type: string): type is FieldType =>
  Object.hasOwn(fieldTypeRules, type);

export type NonEmpty<T> = readonly [T, ...T[]];

export const groupBy = <T>(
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

export const hasManyValues = (type: string) =>
  isFieldType(type) && fieldTypeRules[type].values === "many";

/** One value of a field, as an item of fields or tableCells gives it. */
export interface FieldValue {
  readonly fieldCode: string;
  readonly type: string;
  readonly value: string;
}

const toFieldValue = ([first, ...rest]: NonEmpty<FieldValue>): unknown => {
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

export const toFieldValues = (
  items: readonly FieldValue[],
): RecordForParameter =>
  Object.fromEntries(
    [...groupBy(items, ({ fieldCode }) => fieldCode)].map(
      ([fieldCode, group]) => [fieldCode, { value: toFieldValue(group) }],
    ),
  );
