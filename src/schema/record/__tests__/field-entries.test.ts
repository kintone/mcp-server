import { describe, it, expect } from "vitest";
import { z } from "zod";
import { addRecordListsShape, toAddRecords } from "../field-entries.js";

const addLists = z.object(addRecordListsShape);

const field = (
  fieldCode: string,
  type: string,
  value: string,
  record = "1",
) => ({
  record,
  fieldCode,
  type,
  value,
});

const row = (table: string, rowName: string, record = "1") => ({
  record,
  table,
  row: rowName,
});

const cell = (
  table: string,
  rowName: string,
  fieldCode: string,
  type: string,
  value: string,
  record = "1",
) => ({ record, table, row: rowName, fieldCode, type, value });

const issuesOf = (lists: object) =>
  addLists.safeParse(lists).error?.issues.map(({ path, message }) => ({
    path,
    message,
  }));

const fieldTypes =
  "SINGLE_LINE_TEXT, MULTI_LINE_TEXT, RICH_TEXT, LINK, NUMBER, DATE, TIME, DATETIME, DROP_DOWN, RADIO_BUTTON, CHECK_BOX, MULTI_SELECT, USER_SELECT, ORGANIZATION_SELECT, GROUP_SELECT";

describe("record lists schema", () => {
  it("accepts lists that are left out or empty", () => {
    expect(issuesOf({})).toBeUndefined();
    expect(issuesOf({ fields: [], rows: [], tableCells: [] })).toBeUndefined();
  });

  it("accepts values of every kind", () => {
    expect(
      issuesOf({
        fields: [
          field("title", "SINGLE_LINE_TEXT", "x"),
          field("tags", "CHECK_BOX", "a"),
          field("tags", "CHECK_BOX", "b"),
          field("owner", "USER_SELECT", "user1"),
          field("due", "DATE", ""),
          field("creator", "CREATOR", "user1"),
          field("created", "CREATED_TIME", "2025-01-01T13:30:00Z"),
          field("items", "SUBTABLE", ""),
        ],
        rows: [row("lines", "n1")],
        tableCells: [cell("lines", "n1", "qty", "NUMBER", "3")],
      }),
    ).toBeUndefined();
  });

  it.each([
    {
      description: "an unknown type",
      lists: { fields: [field("f", "TEXT", "x")] },
      path: ["fields", 0, "type"],
      message: `type must be one of ${fieldTypes}, CREATED_TIME, UPDATED_TIME, CREATOR, MODIFIER, SUBTABLE`,
    },
    {
      description: "an emptied RADIO_BUTTON",
      lists: { fields: [field("choice", "RADIO_BUTTON", "")] },
      path: ["fields", 0, "value"],
      message: "RADIO_BUTTON cannot be emptied",
    },
    {
      description: "an emptied CREATOR",
      lists: { fields: [field("creator", "CREATOR", "")] },
      path: ["fields", 0, "value"],
      message: "CREATOR cannot be emptied",
    },
    {
      description: "a SUBTABLE with a value",
      lists: { fields: [field("items", "SUBTABLE", "x")] },
      path: ["fields", 0, "value"],
      message:
        'value must be "" for a SUBTABLE, which removes every row. Give rows and cells in rows and tableCells',
    },
    {
      description: "an item without a field code",
      lists: { fields: [field("", "SINGLE_LINE_TEXT", "x")] },
      path: ["fields", 0, "fieldCode"],
      message: 'fieldCode must not be ""',
    },
    {
      description: "an item without a record",
      lists: { fields: [field("title", "SINGLE_LINE_TEXT", "x", "")] },
      path: ["fields", 0, "record"],
      message: 'record must not be ""',
    },
    {
      description: "a row with a number",
      lists: { rows: [row("items", "3")] },
      path: ["rows", 0, "row"],
      message: 'row must be a name for a new row such as "n1", not a number',
    },
    {
      description: "a cell in a row with a number",
      lists: { tableCells: [cell("items", "3", "qty", "NUMBER", "1")] },
      path: ["tableCells", 0, "row"],
      message: 'row must be a name for a new row such as "n1", not a number',
    },
    {
      description: "an emptied RADIO_BUTTON in a cell",
      lists: {
        tableCells: [cell("items", "n1", "choice", "RADIO_BUTTON", "")],
      },
      path: ["tableCells", 0, "value"],
      message: "RADIO_BUTTON cannot be emptied",
    },
    {
      description: "a cell of a SUBTABLE type",
      lists: { tableCells: [cell("items", "n1", "inner", "SUBTABLE", "")] },
      path: ["tableCells", 0, "type"],
      message: `type must be one of ${fieldTypes}`,
    },
    {
      description: "a cell of a CREATOR type",
      lists: { tableCells: [cell("items", "n1", "by", "CREATOR", "user1")] },
      path: ["tableCells", 0, "type"],
      message: `type must be one of ${fieldTypes}`,
    },
    {
      description: "a single-value field given twice",
      lists: {
        fields: [
          field("title", "SINGLE_LINE_TEXT", "a"),
          field("title", "SINGLE_LINE_TEXT", "b"),
        ],
      },
      path: ["fields", 0, "fieldCode"],
      message: 'Field "title" takes one value but is given more than once',
    },
    {
      description: "a field both emptied and given a value",
      lists: {
        fields: [
          field("tags", "CHECK_BOX", "a"),
          field("tags", "CHECK_BOX", ""),
        ],
      },
      path: ["fields", 0, "fieldCode"],
      message: 'Field "tags" is both emptied and given a value',
    },
    {
      description: "a field emptied twice",
      lists: {
        fields: [
          field("tags", "CHECK_BOX", ""),
          field("tags", "CHECK_BOX", ""),
        ],
      },
      path: ["fields", 0, "fieldCode"],
      message: 'Field "tags" is emptied more than once',
    },
    {
      description: "a cell emptied twice",
      lists: {
        tableCells: [
          cell("items", "n1", "owner", "USER_SELECT", ""),
          cell("items", "n1", "owner", "USER_SELECT", ""),
        ],
      },
      path: ["tableCells", 0, "fieldCode"],
      message: 'Field "owner" is emptied more than once',
    },
    {
      description: "a field with different types",
      lists: {
        fields: [
          field("tags", "CHECK_BOX", "a"),
          field("tags", "MULTI_SELECT", "b"),
        ],
      },
      path: ["fields", 0, "fieldCode"],
      message: 'Field "tags" is given with different types',
    },
    {
      description: "a cell given twice in a row",
      lists: {
        tableCells: [
          cell("items", "n1", "qty", "NUMBER", "1"),
          cell("items", "n1", "qty", "NUMBER", "2"),
        ],
      },
      path: ["tableCells", 0, "fieldCode"],
      message: 'Field "qty" takes one value but is given more than once',
    },
    {
      description: "a row given twice",
      lists: { rows: [row("items", "n1"), row("items", "n1")] },
      path: ["rows", 1, "row"],
      message: 'Row "n1" of "items" is given more than once',
    },
  ])("rejects $description", ({ lists, path, message }) => {
    expect(issuesOf(lists)).toEqual([{ path, message }]);
  });

  it("reports each field and row in the order of its first item", () => {
    expect(
      issuesOf({
        fields: [
          field("title", "SINGLE_LINE_TEXT", "a"),
          field("tags", "CHECK_BOX", "a"),
          field("title", "SINGLE_LINE_TEXT", "b"),
          field("note", "SINGLE_LINE_TEXT", "x"),
          field("tags", "CHECK_BOX", ""),
          field("title", "SINGLE_LINE_TEXT", "c"),
        ],
        rows: [
          row("items", "n1"),
          row("items", "n2"),
          row("items", "n1"),
          row("items", "n2"),
          row("items", "n1"),
        ],
      }),
    ).toEqual([
      {
        path: ["fields", 0, "fieldCode"],
        message: 'Field "title" takes one value but is given more than once',
      },
      {
        path: ["fields", 1, "fieldCode"],
        message: 'Field "tags" is both emptied and given a value',
      },
      {
        path: ["rows", 2, "row"],
        message: 'Row "n1" of "items" is given more than once',
      },
      {
        path: ["rows", 3, "row"],
        message: 'Row "n2" of "items" is given more than once',
      },
      {
        path: ["rows", 4, "row"],
        message: 'Row "n1" of "items" is given more than once',
      },
    ]);
  });

  // A missing key gets a message that says what to send.
  const missingKeyMessages: Record<string, string> = {
    record:
      'Required. Pass the name of the record as given in records, such as "1"',
    fieldCode: "Required. Pass the field code",
    type: 'Required. Pass the field type as returned by kintone-get-form-fields, such as "SINGLE_LINE_TEXT"',
    value: 'Required. Pass one value, or "" to leave the field empty',
    table: "Required. Pass the field code of the SUBTABLE",
    row: 'Required. Pass a name for the row, such as "n1", the same in rows and tableCells',
  };

  // The advertised schema leaves the keys optional, so the back half of
  // withoutAdvertisedRequired is what rejects a missing key.
  it.each([
    ...["record", "fieldCode", "type", "value"].map((key) => ({
      list: "fields",
      item: field("title", "SINGLE_LINE_TEXT", "x"),
      key,
    })),
    ...["record", "table", "row"].map((key) => ({
      list: "rows",
      item: row("items", "n1"),
      key,
    })),
    ...["record", "table", "row", "fieldCode", "type", "value"].map((key) => ({
      list: "tableCells",
      item: cell("items", "n1", "qty", "NUMBER", "1"),
      key,
    })),
  ])("rejects an item of $list without $key", ({ list, item, key }) => {
    const { [key]: _omitted, ...rest } = item as Record<string, string>;
    expect(issuesOf({ [list]: [rest] })).toEqual([
      { path: [list, 0, key], message: missingKeyMessages[key] },
    ]);
  });

  // A key the item does not have is rejected, not dropped, so a value given in
  // another shape does not leave the field empty without a word.
  it.each([
    {
      list: "fields",
      item: { ...field("title", "SINGLE_LINE_TEXT", "x"), values: ["x"] },
      message:
        'Unknown key "values". An item of fields takes only record, fieldCode, type, and value',
    },
    {
      list: "rows",
      item: { ...row("items", "n1"), cells: [] },
      message:
        'Unknown key "cells". An item of rows takes only record, table, and row',
    },
    {
      list: "tableCells",
      item: { ...cell("items", "n1", "qty", "NUMBER", "1"), rowId: "1", x: 1 },
      message:
        'Unknown keys "rowId" and "x". An item of tableCells takes only record, table, row, fieldCode, type, and value',
    },
  ])(
    "rejects an item of $list with an unknown key",
    ({ list, item, message }) => {
      expect(issuesOf({ [list]: [item] })).toEqual([
        { path: [list, 0], message },
      ]);
    },
  );

  it("accepts the same field for different records and rows", () => {
    expect(
      issuesOf({
        fields: [
          field("title", "SINGLE_LINE_TEXT", "a", "1"),
          field("title", "SINGLE_LINE_TEXT", "b", "2"),
        ],
        rows: [row("items", "n1"), row("items", "n1", "2")],
        tableCells: [
          cell("items", "n1", "qty", "NUMBER", "1"),
          cell("items", "n1", "qty", "NUMBER", "2", "2"),
        ],
      }),
    ).toBeUndefined();
  });

  it("shows the accepted types of fields and tableCells as an enum", () => {
    const itemType = z.object({
      items: z.object({ properties: z.object({ type: z.looseObject({}) }) }),
    });
    const { properties } = z
      .object({
        properties: z.object({ fields: itemType, tableCells: itemType }),
      })
      .parse(z.toJSONSchema(addLists, { io: "input" }));

    expect(properties.fields.items.properties.type).toMatchObject({
      type: "string",
      enum: `${fieldTypes}, CREATED_TIME, UPDATED_TIME, CREATOR, MODIFIER, SUBTABLE`.split(
        ", ",
      ),
    });
    expect(properties.tableCells.items.properties.type).toMatchObject({
      type: "string",
      enum: fieldTypes.split(", "),
    });
  });

  it("does not advertise required keys of items or required lists", () => {
    const advertised = z
      .object({
        required: z.array(z.string()).optional(),
        properties: z.record(
          z.string(),
          z.object({ items: z.looseObject({}) }),
        ),
      })
      .parse(z.toJSONSchema(addLists, { io: "input" }));

    expect(advertised.required).toBeUndefined();
    expect(
      Object.values(advertised.properties).map(({ items }) => items.required),
    ).toEqual([undefined, undefined, undefined]);
  });
});

interface TypeCase {
  readonly type: string;
  // The value converted from "a", from "a" and "b", and from "". two is left
  // out for a single-value type, and empty for a type that cannot be emptied.
  readonly one: unknown;
  readonly two?: unknown;
  readonly empty?: unknown;
}

const text = (type: string): TypeCase => ({ type, one: "a", empty: null });
const options = (type: string): TypeCase => ({
  type,
  one: ["a"],
  two: ["a", "b"],
  empty: [],
});
const entities = (type: string): TypeCase => ({
  type,
  one: [{ code: "a" }],
  two: [{ code: "a" }, { code: "b" }],
  empty: [],
});

const cellTypeCases: TypeCase[] = [
  ...[
    "SINGLE_LINE_TEXT",
    "MULTI_LINE_TEXT",
    "RICH_TEXT",
    "LINK",
    "NUMBER",
    "DATE",
    "TIME",
    "DATETIME",
    "DROP_DOWN",
  ].map(text),
  { type: "RADIO_BUTTON", one: "a" },
  ...["CHECK_BOX", "MULTI_SELECT"].map(options),
  ...["USER_SELECT", "ORGANIZATION_SELECT", "GROUP_SELECT"].map(entities),
];

const fieldTypeCases: TypeCase[] = [
  ...cellTypeCases,
  { type: "CREATED_TIME", one: "a" },
  { type: "UPDATED_TIME", one: "a" },
  { type: "CREATOR", one: { code: "a" } },
  { type: "MODIFIER", one: { code: "a" } },
];

const fieldListsOf = (type: string, values: readonly string[]) => ({
  fields: values.map((value) => field("f", type, value)),
});

const cellListsOf = (type: string, values: readonly string[]) => ({
  rows: [row("t", "n1")],
  tableCells: values.map((value) => cell("t", "n1", "f", type, value)),
});

// Each case goes through the schema and then toAddRecords, as a tool does.
const places = [
  {
    list: "fields",
    cases: fieldTypeCases,
    listsOf: fieldListsOf,
    recordOf: (value: unknown) => ({ f: { value } }),
  },
  {
    list: "tableCells",
    cases: cellTypeCases,
    listsOf: cellListsOf,
    recordOf: (value: unknown) => ({
      t: { value: [{ value: { f: { value } } }] },
    }),
  },
];

describe("toAddRecords", () => {
  it.each(
    places.flatMap(({ list, cases, listsOf, recordOf }) =>
      cases.flatMap(({ type, one, two, empty }) =>
        [
          { values: ["a"], value: one },
          { values: ["a", "b"], value: two },
          { values: [""], value: empty },
        ]
          .filter(({ value }) => value !== undefined)
          .map(({ values, value }) => ({
            list,
            type,
            values,
            lists: listsOf(type, values),
            expected: recordOf(value),
          })),
      ),
    ),
  )("converts $type in $list from $values", ({ lists, expected }) => {
    expect(
      toAddRecords({ records: [{ record: "1" }], ...addLists.parse(lists) }),
    ).toEqual([expected]);
  });

  it.each(
    places.flatMap(({ list, cases, listsOf }) =>
      cases
        .filter(({ empty }) => empty === undefined)
        .map(({ type }) => ({ list, type, lists: listsOf(type, [""]) })),
    ),
  )("rejects an emptied $type in $list", ({ list, type, lists }) => {
    expect(issuesOf(lists)).toEqual([
      { path: [list, 0, "value"], message: `${type} cannot be emptied` },
    ]);
    expect(() =>
      toAddRecords({ records: [{ record: "1" }], ...lists }),
    ).toThrow(`${type} cannot be emptied`);
  });

  it("converts values in the shape kintone takes", () => {
    expect(
      toAddRecords({
        records: [{ record: "1" }, { record: "2" }, { record: "3" }],
        fields: [
          field("title", "SINGLE_LINE_TEXT", "x", "1"),
          field("tags", "CHECK_BOX", "a", "2"),
          field("owner", "USER_SELECT", "user1", "2"),
          field("tags", "CHECK_BOX", "b", "2"),
          field("owner", "USER_SELECT", "user2", "2"),
          field("creator", "CREATOR", "user3", "1"),
        ],
      }),
    ).toEqual([
      { title: { value: "x" }, creator: { value: { code: "user3" } } },
      {
        tags: { value: ["a", "b"] },
        owner: { value: [{ code: "user1" }, { code: "user2" }] },
      },
      {},
    ]);
  });

  it("converts emptied fields to the empty value of each type", () => {
    expect(
      toAddRecords({
        records: [{ record: "1" }],
        fields: [
          field("title", "SINGLE_LINE_TEXT", ""),
          field("due", "DATE", ""),
          field("tags", "CHECK_BOX", ""),
          field("owner", "USER_SELECT", ""),
          field("items", "SUBTABLE", ""),
        ],
      }),
    ).toEqual([
      {
        title: { value: null },
        due: { value: null },
        tags: { value: [] },
        owner: { value: [] },
        items: { value: [] },
      },
    ]);
  });

  it("converts rows and cells in the order of rows", () => {
    expect(
      toAddRecords({
        records: [{ record: "1" }, { record: "2" }],
        rows: [
          row("items", "n2"),
          row("items", "n1"),
          row("items", "n3"),
          row("items", "n1", "2"),
        ],
        tableCells: [
          cell("items", "n1", "name", "SINGLE_LINE_TEXT", "a"),
          cell("items", "n2", "name", "SINGLE_LINE_TEXT", "b"),
          cell("items", "n1", "qty", "NUMBER", "3"),
          cell("items", "n1", "name", "SINGLE_LINE_TEXT", "c", "2"),
        ],
      }),
    ).toEqual([
      {
        items: {
          value: [
            { value: { name: { value: "b" } } },
            { value: { name: { value: "a" }, qty: { value: "3" } } },
            { value: {} },
          ],
        },
      },
      { items: { value: [{ value: { name: { value: "c" } } }] } },
    ]);
  });

  it("converts SUBTABLEs in the order of their first rows", () => {
    expect(
      toAddRecords({
        records: [{ record: "1" }, { record: "2" }],
        rows: [
          row("lines", "n1", "2"),
          row("items", "n1"),
          row("lines", "n1"),
          row("items", "n2"),
          row("items", "n1", "2"),
        ],
        tableCells: [
          cell("items", "n2", "qty", "NUMBER", "2"),
          cell("lines", "n1", "qty", "NUMBER", "3", "2"),
          cell("items", "n1", "qty", "NUMBER", "1"),
        ],
      }).map((record) => Object.entries(record)),
    ).toEqual([
      [
        [
          "items",
          {
            value: [
              { value: { qty: { value: "1" } } },
              { value: { qty: { value: "2" } } },
            ],
          },
        ],
        ["lines", { value: [{ value: {} }] }],
      ],
      [
        ["lines", { value: [{ value: { qty: { value: "3" } } }] }],
        ["items", { value: [{ value: {} }] }],
      ],
    ]);
  });

  it("lists every item that points at something not listed", () => {
    expect(() =>
      toAddRecords({
        records: [{ record: "1" }],
        fields: [
          field("title", "SINGLE_LINE_TEXT", "x", "2"),
          field("items", "SUBTABLE", ""),
        ],
        rows: [row("items", "n1")],
        tableCells: [cell("lines", "n9", "qty", "NUMBER", "1")],
      }),
    ).toThrow(
      [
        'fields[0].record "2" is not in records',
        'tableCells[0].row "n9" of "lines" is not in rows. List every new row in rows',
        'rows[0].table "items" is also given in fields. Give a SUBTABLE either in fields as { type: "SUBTABLE", value: "" }, which leaves it with no rows, or in rows and tableCells',
      ].join("\n"),
    );
  });

  it("rejects rows and cells of a record not listed, and a SUBTABLE given in fields with another type", () => {
    expect(() =>
      toAddRecords({
        records: [{ record: "1" }],
        fields: [field("items", "SINGLE_LINE_TEXT", "x")],
        rows: [row("items", "n1"), row("lines", "n1", "2")],
        tableCells: [cell("lines", "n1", "qty", "NUMBER", "1", "2")],
      }),
    ).toThrow(
      [
        'rows[1].record "2" is not in records',
        'tableCells[0].record "2" is not in records',
        'rows[0].table "items" is also given in fields. Give a SUBTABLE either in fields as { type: "SUBTABLE", value: "" }, which leaves it with no rows, or in rows and tableCells',
      ].join("\n"),
    );
  });
});
