import { describe, it, expect } from "vitest";
import { tablesToRead, toAddRecords, toUpdateRecords } from "../to-records.js";
import { addLists, cell, field, issuesOf, row, updateLists } from "./utils.js";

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

describe("tablesToRead", () => {
  it("returns the SUBTABLEs whose rows change, by record", () => {
    expect(
      tablesToRead({
        records: [{ record: "1" }, { record: "2" }, { record: "3" }],
        fields: [
          field("title", "SINGLE_LINE_TEXT", "x", "2"),
          field("items", "SUBTABLE", "", "3"),
        ],
        rows: [row("items", "n1")],
        tableCells: [cell("notes", "7", "memo", "SINGLE_LINE_TEXT", "m")],
        deleteRows: [row("lines", "5")],
      }),
    ).toEqual(new Map([["1", ["items", "notes", "lines"]]]));
  });

  it("lists every problem in how the lists point at each other", () => {
    expect(() =>
      tablesToRead({
        records: [{ record: "1" }, { record: "2" }],
        fields: [field("items", "SUBTABLE", "")],
        tableCells: [
          cell("lines", "5", "qty", "NUMBER", "1"),
          cell("lines", "n1", "qty", "NUMBER", "1"),
        ],
        deleteRows: [row("lines", "5"), row("items", "6"), row("x", "1", "9")],
      }),
    ).toThrow(
      [
        'deleteRows[2].record "9" is not in records',
        'tableCells[1].row "n1" of "lines" is not in rows. List every new row in rows',
        'tableCells[0].row "5" of "lines" is also in deleteRows',
        'deleteRows[1].table "items" is also given in fields. Give a SUBTABLE either in fields as { type: "SUBTABLE", value: "" }, which leaves it with no rows, or in rows, tableCells, and deleteRows',
        'Record "2" has nothing to update. Give its values in fields, rows, tableCells, or deleteRows',
      ].join("\n"),
    );
  });
});

describe("toUpdateRecords", () => {
  const current = new Map([
    [
      "1",
      {
        revision: "7",
        rowIds: new Map([["items", ["101", "102", "103"]]]),
      },
    ],
  ]);

  it("keeps the SUBTABLEs of each record apart, in the order of rows, tableCells, and deleteRows", () => {
    expect(
      toUpdateRecords(
        {
          records: [
            { record: "1", revision: "-1" },
            { record: "2", revision: "-1" },
          ],
          rows: [row("items", "n1", "2"), row("items", "n1")],
          tableCells: [
            cell("lines", "201", "qty", "NUMBER", "1"),
            cell("items", "n1", "qty", "NUMBER", "2", "2"),
            cell("items", "n1", "qty", "NUMBER", "3"),
          ],
          deleteRows: [row("items", "301", "2")],
        },
        new Map([
          [
            "1",
            {
              revision: "7",
              rowIds: new Map([
                ["items", ["101"]],
                ["lines", ["201"]],
              ]),
            },
          ],
          [
            "2",
            {
              revision: "8",
              rowIds: new Map([["items", ["301", "302"]]]),
            },
          ],
        ]),
      ).map(({ id, record }) => [id, Object.entries(record)]),
    ).toEqual([
      [
        "1",
        [
          [
            "items",
            {
              value: [
                { id: "101", value: {} },
                { value: { qty: { value: "3" } } },
              ],
            },
          ],
          ["lines", { value: [{ id: "201", value: { qty: { value: "1" } } }] }],
        ],
      ],
      [
        "2",
        [
          [
            "items",
            {
              value: [
                { id: "302", value: {} },
                { value: { qty: { value: "2" } } },
              ],
            },
          ],
        ],
      ],
    ]);
  });

  it("keeps the current rows that are not deleted and adds new rows last", () => {
    expect(
      toUpdateRecords(
        {
          records: [{ record: "1", revision: "-1" }],
          fields: [field("title", "SINGLE_LINE_TEXT", "x")],
          rows: [row("items", "n2"), row("items", "n1")],
          tableCells: [
            cell("items", "102", "qty", "NUMBER", "9"),
            cell("items", "n1", "name", "SINGLE_LINE_TEXT", "new"),
          ],
          deleteRows: [row("items", "103")],
        },
        current,
      ),
    ).toEqual([
      {
        id: "1",
        revision: "7",
        record: {
          title: { value: "x" },
          items: {
            value: [
              { id: "101", value: {} },
              { id: "102", value: { qty: { value: "9" } } },
              { value: {} },
              { value: { name: { value: "new" } } },
            ],
          },
        },
      },
    ]);
  });

  it("sends an empty list when every current row is deleted", () => {
    expect(
      toUpdateRecords(
        {
          records: [{ record: "1", revision: "7" }],
          deleteRows: [
            row("items", "101"),
            row("items", "102"),
            row("items", "103"),
          ],
        },
        current,
      ),
    ).toEqual([{ id: "1", revision: "7", record: { items: { value: [] } } }]);
  });

  it("passes the revision through when no SUBTABLE rows change", () => {
    expect(
      toUpdateRecords(
        {
          records: [
            { record: "2", revision: "-1" },
            { record: "3", revision: "4" },
          ],
          fields: [
            field("title", "SINGLE_LINE_TEXT", "x", "2"),
            field("items", "SUBTABLE", "", "3"),
          ],
        },
        new Map(),
      ),
    ).toEqual([
      { id: "2", revision: "-1", record: { title: { value: "x" } } },
      { id: "3", revision: "4", record: { items: { value: [] } } },
    ]);
  });

  it.each(["7", "007"])(
    "takes revision %j as the revision of the record read",
    (revision) => {
      expect(
        toUpdateRecords(
          {
            records: [{ record: "1", revision }],
            deleteRows: [row("items", "103")],
          },
          current,
        ),
      ).toEqual([
        {
          id: "1",
          revision: "7",
          record: {
            items: {
              value: [
                { id: "101", value: {} },
                { id: "102", value: {} },
              ],
            },
          },
        },
      ]);
    },
  );

  it.each(["6", "006", "70"])(
    "rejects revision %j, which differs from the revision of the record read",
    (revision) => {
      expect(() =>
        toUpdateRecords(
          {
            records: [{ record: "1", revision }],
            deleteRows: [row("items", "103")],
          },
          current,
        ),
      ).toThrow(
        `records[0].revision "${revision}" does not match the current revision "7" of record "1". Read the record again with kintone-get-records`,
      );
    },
  );

  it("rejects a revision that differs from the record read, and a row ID that the record does not have", () => {
    expect(() =>
      toUpdateRecords(
        {
          records: [{ record: "1", revision: "6" }],
          tableCells: [cell("items", "998", "qty", "NUMBER", "1")],
          deleteRows: [row("items", "999")],
        },
        current,
      ),
    ).toThrow(
      [
        'records[0].revision "6" does not match the current revision "7" of record "1". Read the record again with kintone-get-records',
        'tableCells[0].row "998" is not a row of "items" in record "1". Read the record again with kintone-get-records',
        'deleteRows[0].row "999" is not a row of "items" in record "1". Read the record again with kintone-get-records',
      ].join("\n"),
    );
  });
});

// update takes the types a call can change, and its cells point at an
// existing row by the row ID. Each case goes through the schema, then
// tablesToRead and toUpdateRecords, as the tool does.
const updatePlaces = [
  {
    list: "fields",
    listsOf: fieldListsOf,
    revision: "-1",
    recordOf: (value: unknown) => ({ f: { value } }),
  },
  {
    list: "tableCells",
    listsOf: (type: string, values: readonly string[]) => ({
      tableCells: values.map((value) => cell("t", "101", "f", type, value)),
    }),
    revision: "7",
    recordOf: (value: unknown) => ({
      t: { value: [{ id: "101", value: { f: { value } } }] },
    }),
  },
];

const updateRecordsOf = (lists: object) => {
  const parsed = {
    records: [{ record: "1", revision: "-1" }],
    ...updateLists.parse(lists),
  };
  const read = { revision: "7", rowIds: new Map([["t", ["101"]]]) };
  return toUpdateRecords(
    parsed,
    new Map([...tablesToRead(parsed).keys()].map((record) => [record, read])),
  );
};

describe("toUpdateRecords with each type", () => {
  it.each(
    updatePlaces.flatMap(({ list, listsOf, revision, recordOf }) =>
      cellTypeCases.flatMap(({ type, one, two, empty }) =>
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
            expected: { id: "1", revision, record: recordOf(value) },
          })),
      ),
    ),
  )("converts $type in $list from $values", ({ lists, expected }) => {
    expect(updateRecordsOf(lists)).toEqual([expected]);
  });

  it.each(
    updatePlaces.flatMap(({ list, listsOf }) =>
      cellTypeCases
        .filter(({ empty }) => empty === undefined)
        .map(({ type }) => ({ list, type, lists: listsOf(type, [""]) })),
    ),
  )("rejects an emptied $type in $list", ({ list, type, lists }) => {
    expect(issuesOf(lists, updateLists)).toEqual([
      { path: [list, 0, "value"], message: `${type} cannot be emptied` },
    ]);
  });

  it.each(
    fieldTypeCases
      .filter(({ type }) => !cellTypeCases.some((c) => c.type === type))
      .map(({ type }) => type),
  )("rejects %s in fields, which only add takes", (type) => {
    expect(issuesOf(fieldListsOf(type, ["a"]), updateLists)).toEqual([
      {
        path: ["fields", 0, "type"],
        message: `type must be one of ${cellTypeCases.map((c) => c.type).join(", ")}, SUBTABLE`,
      },
    ]);
  });
});
