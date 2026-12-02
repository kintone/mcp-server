import { describe, it, expect } from "vitest";
import { z } from "zod";
import { addLists, cell, field, issuesOf, row, updateLists } from "./utils.js";

const fieldTypes =
  "SINGLE_LINE_TEXT, MULTI_LINE_TEXT, RICH_TEXT, LINK, NUMBER, DATE, TIME, DATETIME, DROP_DOWN, RADIO_BUTTON, CHECK_BOX, MULTI_SELECT, USER_SELECT, ORGANIZATION_SELECT, GROUP_SELECT";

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

describe("update lists schema", () => {
  it("accepts lists that are left out or empty", () => {
    expect(issuesOf({}, updateLists)).toBeUndefined();
    expect(
      issuesOf(
        { fields: [], rows: [], tableCells: [], deleteRows: [] },
        updateLists,
      ),
    ).toBeUndefined();
  });

  it("accepts row IDs in cells and deleted rows", () => {
    expect(
      issuesOf(
        {
          fields: [field("items", "SUBTABLE", "")],
          rows: [row("lines", "n1")],
          tableCells: [
            cell("lines", "101", "qty", "NUMBER", "3"),
            cell("lines", "n1", "qty", "NUMBER", "4"),
          ],
          deleteRows: [row("lines", "102")],
        },
        updateLists,
      ),
    ).toBeUndefined();
  });

  it.each([
    {
      description: "a field that only add takes",
      lists: { fields: [field("creator", "CREATOR", "user1")] },
      path: ["fields", 0, "type"],
      message: `type must be one of ${fieldTypes}, SUBTABLE`,
    },
    {
      description: "a new row with a number",
      lists: { rows: [row("items", "3")] },
      path: ["rows", 0, "row"],
      message: 'row must be a name for a new row such as "n1", not a number',
    },
    {
      description: "a deleted row with a name",
      lists: { deleteRows: [row("items", "n1")] },
      path: ["deleteRows", 0, "row"],
      message: "row must be a row ID (numeric value as string)",
    },
    {
      description: "a deleted row without a table",
      lists: { deleteRows: [row("", "5")] },
      path: ["deleteRows", 0, "table"],
      message: 'table must not be ""',
    },
    {
      description: "a deleted row given twice",
      lists: { deleteRows: [row("items", "5"), row("items", "5")] },
      path: ["deleteRows", 1, "row"],
      message: 'Row "5" of "items" is given more than once',
    },
    {
      description: "a cell of an existing row given twice",
      lists: {
        tableCells: [
          cell("items", "101", "qty", "NUMBER", "1"),
          cell("items", "101", "qty", "NUMBER", "2"),
        ],
      },
      path: ["tableCells", 0, "fieldCode"],
      message: 'Field "qty" takes one value but is given more than once',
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
      description: "a cell of an existing row emptied twice",
      lists: {
        tableCells: [
          cell("items", "101", "owner", "USER_SELECT", ""),
          cell("items", "101", "owner", "USER_SELECT", ""),
        ],
      },
      path: ["tableCells", 0, "fieldCode"],
      message: 'Field "owner" is emptied more than once',
    },
  ])("rejects $description", ({ lists, path, message }) => {
    expect(issuesOf(lists, updateLists)).toEqual([{ path, message }]);
  });

  // The items of fields, rows, and tableCells are shared with add.
  it.each([
    {
      list: "fields",
      item: { ...field("title", "SINGLE_LINE_TEXT", "x"), revision: "3" },
      message:
        'Unknown key "revision". An item of fields takes only record, fieldCode, type, and value',
    },
    {
      list: "tableCells",
      item: { ...cell("items", "101", "qty", "NUMBER", "1"), id: "101" },
      message:
        'Unknown key "id". An item of tableCells takes only record, table, row, fieldCode, type, and value',
    },
    {
      list: "deleteRows",
      item: { ...row("items", "101"), rowId: "101" },
      message:
        'Unknown key "rowId". An item of deleteRows takes only record, table, and row',
    },
  ])(
    "rejects an item of $list with an unknown key",
    ({ list, item, message }) => {
      expect(issuesOf({ [list]: [item] }, updateLists)).toEqual([
        { path: [list, 0], message },
      ]);
    },
  );

  // update points at a record by its ID, and at an existing row by its row
  // ID, so these keys have messages of their own. The other keys are shared
  // with add.
  const updateMissingKeyMessages: Record<string, string> = {
    record: 'Required. Pass the record ID as given in records, such as "1"',
    "tableCells.row":
      "Required. Pass the row ID from kintone-get-records, or the name of a new row as given in rows",
    "deleteRows.row": "Required. Pass the row ID from kintone-get-records",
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
      item: cell("items", "101", "qty", "NUMBER", "1"),
      key,
    })),
    ...["record", "table", "row"].map((key) => ({
      list: "deleteRows",
      item: row("items", "101"),
      key,
    })),
  ])("rejects an item of $list without $key", ({ list, item, key }) => {
    const { [key]: _omitted, ...rest } = item as Record<string, string>;
    expect(issuesOf({ [list]: [rest] }, updateLists)).toEqual([
      {
        path: [list, 0, key],
        message:
          updateMissingKeyMessages[`${list}.${key}`] ??
          updateMissingKeyMessages[key] ??
          missingKeyMessages[key],
      },
    ]);
  });

  it("shows the accepted types of fields and tableCells as an enum", () => {
    const itemType = z.object({
      items: z.object({ properties: z.object({ type: z.looseObject({}) }) }),
    });
    const { properties } = z
      .object({
        properties: z.object({ fields: itemType, tableCells: itemType }),
      })
      .parse(z.toJSONSchema(updateLists, { io: "input" }));

    expect(properties.fields.items.properties.type).toMatchObject({
      type: "string",
      enum: `${fieldTypes}, SUBTABLE`.split(", "),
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
      .parse(z.toJSONSchema(updateLists, { io: "input" }));

    expect(advertised.required).toBeUndefined();
    expect(
      Object.values(advertised.properties).map(({ items }) => items.required),
    ).toEqual([undefined, undefined, undefined, undefined]);
  });
});
