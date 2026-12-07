import { describe, it, expect, vi, beforeEach } from "vitest";
import { z } from "zod";
import { addSchema, moveSchema } from "../../../../../schema/app/index.js";
import { patchFormLayout } from "../index.js";
import { createMockClient } from "../../../../../__tests__/utils.js";

const mockGetFormLayout = vi.fn();
const mockUpdateFormLayout = vi.fn();

const basicLabel = {
  type: "LABEL",
  label: "<div>Basic information</div>",
  elementId: "",
  size: { width: "118" },
};
const name = { type: "SINGLE_LINE_TEXT", code: "name", size: { width: "372" } };
const tab = {
  type: "SPACER",
  elementId: "tab",
  size: { width: "744", height: "28" },
};
const memo = {
  type: "MULTI_LINE_TEXT",
  code: "memo",
  size: { width: "744", innerHeight: "125" },
};
const related = { type: "REFERENCE_TABLE", code: "related" };
const price = { type: "NUMBER", code: "price", size: { width: "120" } };
const quantity = { type: "NUMBER", code: "quantity", size: { width: "80" } };
const notesLabel = {
  type: "LABEL",
  label: "<div>Notes</div>",
  elementId: "",
  size: { width: "200" },
};
const notesSpacer = {
  type: "SPACER",
  elementId: "",
  size: { width: "100", height: "50" },
};
const line = { type: "HR", elementId: "line", size: { width: "600" } };

// 0: ROW, 1: ROW, 2: ROW, 3: SUBTABLE "items", 4: GROUP "details", 5: ROW
const currentLayout = () =>
  structuredClone([
    { type: "ROW", fields: [basicLabel, name] },
    { type: "ROW", fields: [tab] },
    { type: "ROW", fields: [memo, related] },
    { type: "SUBTABLE", code: "items", fields: [price, quantity] },
    {
      type: "GROUP",
      code: "details",
      layout: [{ type: "ROW", fields: [notesLabel, notesSpacer] }],
    },
    { type: "ROW", fields: [line] },
  ]);

const noValues = {
  label: "",
  elementId: "",
  width: "",
  height: "",
  innerHeight: "",
};
type Values = Partial<typeof noValues>;

interface At {
  group?: string;
  row: number;
  column: number;
  type: string;
  code?: string;
}

interface To {
  toGroup?: string;
  toRow: number;
  toColumn?: number;
  toNewRow?: string;
  toType?: string;
  toCode?: string;
}

const to = (destination: To) => ({
  toGroup: "",
  toColumn: 0,
  toNewRow: "",
  toType: "",
  toCode: "",
  ...destination,
});

const update = (at: At, values: Values) => ({
  group: "",
  code: "",
  ...at,
  ...noValues,
  ...values,
});
const remove = ({ code: _code, ...at }: At) => ({ group: "", ...at });
const move = (at: At, destination: To) => ({
  group: "",
  code: "",
  ...at,
  ...to(destination),
});
const add = (type: string, values: Values, destination: To) => ({
  type,
  ...noValues,
  ...values,
  ...to(destination),
});
const rowMove = (
  at: { group?: string; row: number; type: string; code?: string },
  { toGroup = "", toRow, toType = "", toCode = "" }: To,
) => ({ group: "", code: "", ...at, toGroup, toRow, toType, toCode });

interface Items {
  revision?: string;
  updates?: Array<ReturnType<typeof update>>;
  adds?: Array<ReturnType<typeof add>>;
  removes?: Array<ReturnType<typeof remove>>;
  moves?: Array<ReturnType<typeof move>>;
  rowMoves?: Array<ReturnType<typeof rowMove>>;
}

const callPatch = ({ revision = "5", ...items }: Items) => {
  const client = createMockClient();
  client.app.getFormLayout = mockGetFormLayout;
  client.app.updateFormLayout = mockUpdateFormLayout;
  return patchFormLayout.callback({ app: "1", revision, ...items }, { client });
};

const writtenLayout = () => mockUpdateFormLayout.mock.calls[0][0].layout;

const expectRejected = async (items: Items, message: string) => {
  await expect(callPatch(items)).rejects.toThrow(message);
  expect(mockUpdateFormLayout).not.toHaveBeenCalled();
};

describe("patch-form-layout tool", () => {
  let readLayout: ReturnType<typeof currentLayout>;

  beforeEach(() => {
    vi.clearAllMocks();
    readLayout = currentLayout();
    mockGetFormLayout.mockResolvedValue({ layout: readLayout, revision: "5" });
    mockUpdateFormLayout.mockResolvedValue({ revision: "6" });
  });

  describe("tool configuration", () => {
    it("is named kintone-patch-form-layout", () => {
      expect(patchFormLayout.name).toBe("kintone-patch-form-layout");
    });

    it("points to the preview layout, the other layout and field tools, and deployment", () => {
      const { description } = patchFormLayout.config;
      expect(description).toContain(
        "kintone-get-form-layout with preview: true",
      );
      expect(description).toContain("kintone-update-form-layout");
      expect(description).toContain("kintone-add-form-fields");
      expect(description).toContain("kintone-delete-form-fields");
      expect(description).toContain("kintone-update-form-fields");
      expect(description).toContain("kintone-deploy-app");
    });

    const inputSchema = z.object(patchFormLayout.config.inputSchema);
    const lists = {
      updates: update({ row: 0, column: 0, type: "LABEL" }, { label: "x" }),
      adds: add("LABEL", { label: "x" }, { toRow: 0 }),
      removes: remove({ row: 0, column: 0, type: "LABEL" }),
      moves: move({ row: 0, column: 0, type: "LABEL" }, { toRow: 1 }),
      rowMoves: rowMove({ row: 0, type: "ROW" }, { toRow: 2 }),
    };

    it.each(Object.entries(lists))(
      "accepts %s items that have every key",
      (list, item) => {
        expect(
          inputSchema.safeParse({ app: "1", revision: "5", [list]: [item] })
            .success,
        ).toBe(true);
      },
    );

    it.each(
      Object.entries(lists).flatMap(([list, item]) =>
        Object.keys(item).map((key) => ({ list, item, key })),
      ),
    )(
      "rejects $list items without $key and asks for every key",
      ({ list, item, key }) => {
        const withoutKey = Object.fromEntries(
          Object.entries(item).filter(([entry]) => entry !== key),
        );
        const result = inputSchema.safeParse({
          app: "1",
          revision: "5",
          [list]: [withoutKey],
        });
        expect(result.error?.issues).toEqual([
          expect.objectContaining({
            path: [list, 0, key],
            message:
              typeof Object.entries(item).find(
                ([entry]) => entry === key,
              )?.[1] === "number"
                ? "Every key of an item is required. Give the 0-based index."
                : 'Every key of an item is required. Give "" for a key that is not used.',
          }),
        ]);
      },
    );

    it.each([
      { list: "adds", shape: addSchema.shape },
      { list: "moves", shape: moveSchema.shape },
    ])(
      "explains toType and toCode of $list items for a new row",
      ({ shape }) => {
        expect(shape.toType.description).toContain(
          "When toNewRow is used: type of the row toRow (ROW, GROUP or SUBTABLE)",
        );
        expect(shape.toCode.description).toContain(
          'When toNewRow is used: field code of the row toRow ("" for a ROW)',
        );
      },
    );

    it.each(["updates", "adds", "moves"] as const)(
      "gives an example of %s items that has every key",
      (list) => {
        const description =
          patchFormLayout.config.inputSchema[list].description ?? "";
        const example: Record<string, unknown> = JSON.parse(
          description.slice(description.indexOf("Example: ") + 9),
        );
        expect(Object.keys(example).sort()).toEqual(
          Object.keys(lists[list]).sort(),
        );
        expect(
          inputSchema.safeParse({ app: "1", revision: "5", [list]: [example] })
            .success,
        ).toBe(true);
      },
    );

    it.each([
      { item: { ...lists.updates, row: -1 }, description: "a negative row" },
      {
        item: { ...lists.updates, column: 0.5 },
        description: "a fractional column",
      },
      { item: { ...lists.updates, label: null }, description: "a null value" },
    ])("rejects $description", ({ item }) => {
      expect(
        inputSchema.safeParse({ app: "1", revision: "5", updates: [item] })
          .success,
      ).toBe(false);
    });

    it("rejects a call without revision", () => {
      expect(
        inputSchema.safeParse({ app: "1", updates: [lists.updates] }).success,
      ).toBe(false);
    });

    it("accepts a call that leaves out every list", () => {
      expect(inputSchema.safeParse({ app: "1", revision: "5" }).success).toBe(
        true,
      );
    });
  });

  describe("calls", () => {
    it("reads the preview layout and writes it back once with the read revision", async () => {
      const result = await callPatch({
        updates: [
          update({ row: 0, column: 0, type: "LABEL" }, { label: "<b>New</b>" }),
        ],
      });

      expect(mockGetFormLayout).toHaveBeenCalledWith({
        app: "1",
        preview: true,
      });
      expect(mockUpdateFormLayout).toHaveBeenCalledTimes(1);
      expect(mockUpdateFormLayout.mock.calls[0][0]).toMatchObject({
        app: "1",
        revision: "5",
      });
      expect(result.structuredContent).toEqual({ revision: "6" });
      expect(result.content).toEqual([
        { type: "text", text: JSON.stringify({ revision: "6" }, null, 2) },
      ]);
    });

    it.each([
      { items: {}, description: "no list" },
      {
        items: { updates: [], adds: [], removes: [], moves: [], rowMoves: [] },
        description: "only empty lists",
      },
    ])(
      "rejects a call with $description without reading",
      async ({ items }) => {
        await expectRejected(
          items,
          "Nothing to change. Give at least one item in updates, adds, removes, moves or rowMoves.",
        );
        expect(mockGetFormLayout).not.toHaveBeenCalled();
      },
    );

    it("writes back every element it did not change as read", async () => {
      await callPatch({
        updates: [
          update({ row: 1, column: 0, type: "SPACER" }, { height: "1" }),
        ],
      });

      const expected = currentLayout();
      expected[1].fields = [{ ...tab, size: { width: "744", height: "1" } }];
      expect(writtenLayout()).toEqual(expected);
    });

    it("does not modify the layout it read", async () => {
      await callPatch({
        updates: [
          update({ row: 1, column: 0, type: "SPACER" }, { height: "1" }),
        ],
        removes: [remove({ row: 0, column: 0, type: "LABEL" })],
        moves: [
          move(
            { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
            { toRow: 1, toColumn: 1 },
          ),
        ],
        rowMoves: [
          rowMove({ row: 5, type: "ROW" }, { toRow: 0, toType: "ROW" }),
        ],
      });

      expect(readLayout).toEqual(currentLayout());
    });
  });

  describe("updates", () => {
    it("changes the text of a LABEL and leaves its other keys", async () => {
      await callPatch({
        updates: [
          update({ row: 0, column: 0, type: "LABEL" }, { label: "<b>New</b>" }),
        ],
      });

      expect(writtenLayout()[0].fields[0]).toEqual({
        ...basicLabel,
        label: "<b>New</b>",
      });
    });

    it("changes the width and height of a SPACER", async () => {
      await callPatch({
        updates: [
          update(
            { row: 1, column: 0, type: "SPACER" },
            { width: "300", height: "80" },
          ),
        ],
      });

      expect(writtenLayout()[1].fields[0]).toEqual({
        ...tab,
        size: { width: "300", height: "80" },
      });
    });

    it("changes the inner height of a MULTI_LINE_TEXT", async () => {
      await callPatch({
        updates: [
          update(
            { row: 2, column: 0, type: "MULTI_LINE_TEXT", code: "memo" },
            { innerHeight: "200" },
          ),
        ],
      });

      expect(writtenLayout()[2].fields[0].size).toEqual({
        width: "744",
        innerHeight: "200",
      });
    });

    it.each([
      { at: { row: 0, column: 0, type: "LABEL" }, path: [0, 0] },
      { at: { row: 1, column: 0, type: "SPACER" }, path: [1, 0] },
      { at: { row: 5, column: 0, type: "HR" }, path: [5, 0] },
    ])("changes the element ID of a $at.type", async ({ at, path }) => {
      await callPatch({ updates: [update(at, { elementId: "new-id" })] });

      expect(writtenLayout()[path[0]].fields[path[1]].elementId).toBe("new-id");
    });

    it("changes a field inside a SUBTABLE", async () => {
      await callPatch({
        updates: [
          update(
            { row: 3, column: 0, type: "NUMBER", code: "price" },
            { width: "90" },
          ),
        ],
      });

      expect(writtenLayout()[3].fields[0].size).toEqual({ width: "90" });
    });

    it("changes elements inside a GROUP", async () => {
      await callPatch({
        updates: [
          update(
            { group: "details", row: 0, column: 0, type: "LABEL" },
            { label: "<div>Remarks</div>" },
          ),
          update(
            { group: "details", row: 0, column: 1, type: "SPACER" },
            { height: "10" },
          ),
        ],
      });

      expect(writtenLayout()[4].layout[0].fields).toEqual([
        { ...notesLabel, label: "<div>Remarks</div>" },
        { ...notesSpacer, size: { width: "100", height: "10" } },
      ]);
    });

    it("applies updates to the same element in order", async () => {
      await callPatch({
        updates: [
          update({ row: 1, column: 0, type: "SPACER" }, { height: "40" }),
          update({ row: 1, column: 0, type: "SPACER" }, { height: "60" }),
        ],
      });

      expect(writtenLayout()[1].fields[0].size.height).toBe("60");
    });

    it.each([
      {
        description: "a GROUP that does not exist",
        item: update(
          { group: "missing", row: 0, column: 0, type: "LABEL" },
          { label: "x" },
        ),
        message: 'updates[0]: there is no GROUP with code "missing"',
      },
      {
        description: "a row out of range",
        item: update({ row: 6, column: 0, type: "LABEL" }, { label: "x" }),
        message: "updates[0]: row 6 is out of range (the layout has 6 rows)",
      },
      {
        description: "a row out of range inside a GROUP",
        item: update(
          { group: "details", row: 1, column: 0, type: "LABEL" },
          { label: "x" },
        ),
        message: "updates[0]: row 1 is out of range (the layout has 1 rows)",
      },
      {
        description: "a GROUP as the row",
        item: update({ row: 4, column: 0, type: "LABEL" }, { label: "x" }),
        message:
          'updates[0]: row 4 is the GROUP "details"; set group to "details" to point at the elements inside it',
      },
      {
        description: "a column out of range",
        item: update({ row: 1, column: 1, type: "SPACER" }, { height: "1" }),
        message: "updates[0]: column 1 is out of range (row 1 has 1 elements)",
      },
      {
        description: "a type that does not match the element",
        item: update({ row: 0, column: 1, type: "LABEL" }, { label: "x" }),
        message:
          "updates[0]: the element at row 0, column 1 is SINGLE_LINE_TEXT, not LABEL",
      },
      {
        description: "a type that does not match inside a GROUP",
        item: update(
          { group: "details", row: 0, column: 1, type: "LABEL" },
          { label: "x" },
        ),
        message:
          'updates[0]: the element at row 0, column 1 of GROUP "details" is SPACER, not LABEL',
      },
      {
        description: "a code that does not match the field",
        item: update(
          { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "company" },
          { width: "400" },
        ),
        message:
          'updates[0]: the element at row 0, column 1 has code "name", not "company"',
      },
      {
        description: "an empty code for a field",
        item: update(
          { row: 0, column: 1, type: "SINGLE_LINE_TEXT" },
          { width: "400" },
        ),
        message:
          'updates[0]: the element at row 0, column 1 has code "name", not ""',
      },
      {
        description: "a code for an element that has none",
        item: update(
          { row: 1, column: 0, type: "SPACER", code: "tab" },
          { height: "1" },
        ),
        message:
          'updates[0]: the element at row 1, column 0 has code "", not "tab"',
      },
      {
        description: "label on an element other than LABEL",
        item: update({ row: 1, column: 0, type: "SPACER" }, { label: "x" }),
        message: "updates[0]: label applies only to LABEL, not SPACER",
      },
      {
        description: "elementId on a field",
        item: update(
          { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
          { elementId: "x" },
        ),
        message:
          "updates[0]: elementId applies only to LABEL, SPACER and HR, not SINGLE_LINE_TEXT",
      },
      {
        description: "width on a REFERENCE_TABLE",
        item: update(
          { row: 2, column: 1, type: "REFERENCE_TABLE", code: "related" },
          { width: "100" },
        ),
        message: "updates[0]: width does not apply to REFERENCE_TABLE",
      },
      {
        description: "height on an element other than SPACER",
        item: update({ row: 0, column: 0, type: "LABEL" }, { height: "10" }),
        message: "updates[0]: height applies only to SPACER, not LABEL",
      },
      {
        description: "innerHeight on an element other than text areas",
        item: update(
          { row: 1, column: 0, type: "SPACER" },
          { innerHeight: "10" },
        ),
        message:
          "updates[0]: innerHeight applies only to MULTI_LINE_TEXT and RICH_TEXT, not SPACER",
      },
      {
        description: "a width that is not a number",
        item: update(
          { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
          { width: "abc" },
        ),
        message:
          'updates[0]: width must be "" or a positive integer as string, not "abc"',
      },
      {
        description: "a height of 0",
        item: update({ row: 1, column: 0, type: "SPACER" }, { height: "0" }),
        message:
          'updates[0]: height must be "" or a positive integer as string, not "0"',
      },
      {
        description: "an innerHeight that is not an integer",
        item: update(
          { row: 2, column: 0, type: "MULTI_LINE_TEXT", code: "memo" },
          { innerHeight: "1.5" },
        ),
        message:
          'updates[0]: innerHeight must be "" or a positive integer as string, not "1.5"',
      },
      {
        description: "an update that changes nothing",
        item: update({ row: 0, column: 0, type: "LABEL" }, {}),
        message:
          "updates[0]: nothing to change; set at least one of label, elementId, width, height and innerHeight",
      },
    ])("rejects $description and writes nothing", async ({ item, message }) => {
      await expectRejected({ updates: [item] }, message);
    });

    it("reports every invalid item at once and applies none of them", async () => {
      await expectRejected(
        {
          updates: [
            update({ row: 1, column: 0, type: "SPACER" }, { height: "1" }),
            update({ row: 9, column: 0, type: "LABEL" }, { label: "x" }),
            update(
              { row: 0, column: 0, type: "LABEL" },
              { height: "1", innerHeight: "1" },
            ),
          ],
          removes: [remove({ row: 0, column: 1, type: "SINGLE_LINE_TEXT" })],
        },
        "Nothing was changed because of the following errors:\n" +
          "updates[1]: row 9 is out of range (the layout has 6 rows)\n" +
          "updates[2]: height applies only to SPACER, not LABEL\n" +
          "updates[2]: innerHeight applies only to MULTI_LINE_TEXT and RICH_TEXT, not LABEL\n" +
          "removes[0]: only LABEL, SPACER and HR elements can be removed here; delete fields with kintone-delete-form-fields",
      );
    });
  });

  describe("revision", () => {
    it.each([
      {
        list: "updates",
        item: update({ row: 1, column: 0, type: "SPACER" }, { height: "1" }),
      },
      { list: "adds", item: add("HR", {}, { toRow: 0 }) },
      { list: "removes", item: remove({ row: 1, column: 0, type: "SPACER" }) },
      {
        list: "moves",
        item: move({ row: 1, column: 0, type: "SPACER" }, { toRow: 0 }),
      },
      {
        list: "rowMoves",
        item: rowMove({ row: 1, type: "ROW" }, { toRow: 0 }),
      },
    ])(
      'rejects "-1" in a call with $list without reading',
      async ({ list, item }) => {
        await expectRejected(
          { revision: "-1", [list]: [item] },
          'Revision "-1" is not accepted. Pass the revision returned by kintone-get-form-layout with preview: true.',
        );
        expect(mockGetFormLayout).not.toHaveBeenCalled();
      },
    );

    it("stops and asks to read the preview layout again when the revision differs", async () => {
      await expectRejected(
        {
          revision: "4",
          updates: [
            update({ row: 1, column: 0, type: "SPACER" }, { height: "1" }),
          ],
        },
        "Revision 4 does not match the current revision 5 of the preview layout. Read the layout again with kintone-get-form-layout with preview: true",
      );
    });
  });

  describe("removes", () => {
    it("removes a LABEL and keeps the rest of the row", async () => {
      await callPatch({
        removes: [remove({ row: 0, column: 0, type: "LABEL" })],
      });

      expect(writtenLayout()[0].fields).toEqual([name]);
    });

    it("removes a row left with no elements", async () => {
      await callPatch({
        removes: [remove({ row: 1, column: 0, type: "SPACER" })],
      });

      const expected = currentLayout();
      expected.splice(1, 1);
      expect(writtenLayout()).toEqual(expected);
    });

    it("keeps a GROUP left with no elements", async () => {
      await callPatch({
        removes: [
          remove({ group: "details", row: 0, column: 0, type: "LABEL" }),
          remove({ group: "details", row: 0, column: 1, type: "SPACER" }),
        ],
      });

      expect(writtenLayout()[4]).toEqual({
        type: "GROUP",
        code: "details",
        layout: [],
      });
    });

    it.each([
      {
        description: "a field",
        items: {
          removes: [remove({ row: 0, column: 1, type: "SINGLE_LINE_TEXT" })],
        },
        message:
          "removes[0]: only LABEL, SPACER and HR elements can be removed here; delete fields with kintone-delete-form-fields",
      },
      {
        description: "a type that does not match",
        items: { removes: [remove({ row: 0, column: 0, type: "SPACER" })] },
        message:
          "removes[0]: the element at row 0, column 0 is LABEL, not SPACER",
      },
      {
        description: "the same element twice",
        items: {
          removes: [
            remove({ row: 0, column: 0, type: "LABEL" }),
            remove({ row: 0, column: 0, type: "LABEL" }),
          ],
        },
        message:
          "removes[1]: the element is already removed or moved by removes[0]",
      },
      {
        description: "an element that updates change",
        items: {
          updates: [
            update({ row: 0, column: 0, type: "LABEL" }, { label: "x" }),
          ],
          removes: [remove({ row: 0, column: 0, type: "LABEL" })],
        },
        message:
          "removes[0]: the element is also changed by updates; do not change an element you remove",
      },
    ])("rejects $description", async ({ items, message }) => {
      await expectRejected(items, message);
    });
  });

  describe("adds", () => {
    it("adds an element before what is at the destination", async () => {
      await callPatch({
        adds: [
          add(
            "LABEL",
            { label: "<b>Name</b>", elementId: "name-label", width: "90" },
            {
              toRow: 0,
              toColumn: 1,
              toType: "SINGLE_LINE_TEXT",
              toCode: "name",
            },
          ),
        ],
      });

      expect(writtenLayout()[0].fields).toEqual([
        basicLabel,
        {
          type: "LABEL",
          label: "<b>Name</b>",
          elementId: "name-label",
          size: { width: "90" },
        },
        name,
      ]);
    });

    it('adds an element at the end of a row, leaving values "" to kintone', async () => {
      await callPatch({
        adds: [add("HR", {}, { toGroup: "details", toRow: 0, toColumn: 2 })],
      });

      expect(writtenLayout()[4].layout[0].fields).toEqual([
        notesLabel,
        notesSpacer,
        { type: "HR" },
      ]);
    });

    it("adds a SPACER with its size", async () => {
      await callPatch({
        adds: [
          add(
            "SPACER",
            { width: "20", height: "30" },
            { toRow: 1, toColumn: 1 },
          ),
        ],
      });

      expect(writtenLayout()[1].fields[1]).toEqual({
        type: "SPACER",
        size: { width: "20", height: "30" },
      });
    });

    it("puts elements added at the same destination in order", async () => {
      await callPatch({
        adds: [
          add(
            "LABEL",
            { label: "1" },
            { toRow: 1, toColumn: 0, toType: "SPACER" },
          ),
          add(
            "LABEL",
            { label: "2" },
            { toRow: 1, toColumn: 0, toType: "SPACER" },
          ),
        ],
      });

      expect(
        writtenLayout()[1].fields.map(
          (field: { label?: string; type: string }) =>
            field.label ?? field.type,
        ),
      ).toEqual(["1", "2", "SPACER"]);
    });

    it.each([
      {
        description: "a field",
        item: add("SINGLE_LINE_TEXT", {}, { toRow: 0 }),
        message:
          "adds[0]: only LABEL, SPACER and HR elements can be added here; add fields with kintone-add-form-fields and move them",
      },
      {
        description: "a value the type does not have",
        item: add("HR", { innerHeight: "10" }, { toRow: 0 }),
        message:
          "adds[0]: innerHeight applies only to MULTI_LINE_TEXT and RICH_TEXT, not HR",
      },
      {
        description: "a height that is not a number",
        item: add("SPACER", { height: "-10" }, { toRow: 0 }),
        message:
          'adds[0]: height must be "" or a positive integer as string, not "-10"',
      },
      {
        description: "an element in a SUBTABLE",
        item: add(
          "LABEL",
          { label: "x" },
          { toRow: 3, toType: "NUMBER", toCode: "price" },
        ),
        message: "adds[0]: a LABEL cannot be put in a SUBTABLE",
      },
      {
        description: "a destination type that does not match",
        item: add(
          "LABEL",
          { label: "x" },
          { toRow: 0, toColumn: 1, toType: "LABEL" },
        ),
        message:
          'adds[0]: the destination row 0, column 1 is SINGLE_LINE_TEXT "name", not LABEL ""',
      },
      {
        description: "a destination code that does not match",
        item: add(
          "LABEL",
          { label: "x" },
          {
            toRow: 0,
            toColumn: 1,
            toType: "SINGLE_LINE_TEXT",
            toCode: "title",
          },
        ),
        message:
          'adds[0]: the destination row 0, column 1 is SINGLE_LINE_TEXT "name", not SINGLE_LINE_TEXT "title"',
      },
      {
        description: "the end given for an element",
        item: add("LABEL", { label: "x" }, { toRow: 1, toColumn: 0 }),
        message:
          'adds[0]: the destination row 1, column 0 is SPACER "", not the end',
      },
      {
        description: "a column beyond the end",
        item: add("LABEL", { label: "x" }, { toRow: 1, toColumn: 2 }),
        message: "adds[0]: toColumn 2 is out of range (row 1 has 1 elements)",
      },
      {
        description: "a row beyond the end",
        item: add("LABEL", { label: "x" }, { toRow: 6 }),
        message:
          "adds[0]: toRow 6 is out of range (the layout has 6 rows); set toNewRow to put it in a new row",
      },
      {
        description: "a GROUP as the destination row",
        item: add("LABEL", { label: "x" }, { toRow: 4 }),
        message:
          'adds[0]: toRow 4 is the GROUP "details"; set toGroup to "details" to put it inside',
      },
      {
        description: "a GROUP that does not exist",
        item: add("LABEL", { label: "x" }, { toGroup: "missing", toRow: 0 }),
        message: 'adds[0]: there is no GROUP with code "missing"',
      },
    ])("rejects $description", async ({ item, message }) => {
      await expectRejected({ adds: [item] }, message);
    });
  });

  describe("moves", () => {
    it("moves a field to another row", async () => {
      await callPatch({
        moves: [
          move(
            { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
            { toRow: 1, toColumn: 1 },
          ),
        ],
      });

      expect(writtenLayout()[0].fields).toEqual([basicLabel]);
      expect(writtenLayout()[1].fields).toEqual([tab, name]);
    });

    it("moves an element into a GROUP and removes the row left empty", async () => {
      await callPatch({
        moves: [
          move(
            { row: 1, column: 0, type: "SPACER" },
            { toGroup: "details", toRow: 0, toColumn: 0, toType: "LABEL" },
          ),
        ],
      });

      const layout = writtenLayout();
      expect(layout).toHaveLength(5);
      expect(layout[3].layout[0].fields).toEqual([
        tab,
        notesLabel,
        notesSpacer,
      ]);
    });

    it("moves an element out of a GROUP", async () => {
      await callPatch({
        moves: [
          move(
            { group: "details", row: 0, column: 0, type: "LABEL" },
            { toRow: 5, toColumn: 0, toType: "HR" },
          ),
        ],
      });

      expect(writtenLayout()[4].layout[0].fields).toEqual([notesSpacer]);
      expect(writtenLayout()[5].fields).toEqual([notesLabel, line]);
    });

    it("reorders the fields of a SUBTABLE", async () => {
      await callPatch({
        moves: [
          move(
            { row: 3, column: 1, type: "NUMBER", code: "quantity" },
            { toRow: 3, toColumn: 0, toType: "NUMBER", toCode: "price" },
          ),
        ],
      });

      expect(writtenLayout()[3].fields).toEqual([quantity, price]);
    });

    it("counts every position in the layout as read", async () => {
      await callPatch({
        removes: [remove({ row: 0, column: 0, type: "LABEL" })],
        moves: [
          move(
            { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
            {
              toRow: 2,
              toColumn: 1,
              toType: "REFERENCE_TABLE",
              toCode: "related",
            },
          ),
        ],
        adds: [add("HR", {}, { toRow: 2, toColumn: 2 })],
      });

      const layout = writtenLayout();
      expect(layout[0].fields).toEqual([tab]);
      expect(layout[1].fields).toEqual([memo, name, related, { type: "HR" }]);
    });

    it("puts an element before the original place of a destination that also moves", async () => {
      await callPatch({
        moves: [
          move(
            { row: 2, column: 1, type: "REFERENCE_TABLE", code: "related" },
            {
              toRow: 0,
              toColumn: 1,
              toType: "SINGLE_LINE_TEXT",
              toCode: "name",
            },
          ),
          move(
            { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
            { toRow: 1, toColumn: 0, toType: "SPACER" },
          ),
        ],
      });

      const layout = writtenLayout();
      expect(layout[0].fields).toEqual([basicLabel, related]);
      expect(layout[1].fields).toEqual([name, tab]);
      expect(layout[2].fields).toEqual([memo]);
    });

    it("puts moved elements before added ones at the same destination", async () => {
      await callPatch({
        adds: [add("HR", {}, { toRow: 1, toColumn: 1 })],
        moves: [
          move({ row: 0, column: 0, type: "LABEL" }, { toRow: 1, toColumn: 1 }),
        ],
      });

      expect(writtenLayout()[1].fields).toEqual([
        tab,
        basicLabel,
        { type: "HR" },
      ]);
    });

    it("changes and moves the same element", async () => {
      await callPatch({
        updates: [
          update(
            { row: 0, column: 0, type: "LABEL" },
            { label: "<b>Moved</b>" },
          ),
        ],
        moves: [
          move({ row: 0, column: 0, type: "LABEL" }, { toRow: 1, toColumn: 1 }),
        ],
      });

      expect(writtenLayout()[1].fields).toEqual([
        tab,
        { ...basicLabel, label: "<b>Moved</b>" },
      ]);
    });

    it.each([
      {
        description: "a field out of a SUBTABLE",
        items: {
          moves: [
            move(
              { row: 3, column: 0, type: "NUMBER", code: "price" },
              { toRow: 1, toColumn: 1 },
            ),
          ],
        },
        message:
          'moves[0]: elements in the SUBTABLE "items" can only be moved within it',
      },
      {
        description: "a field into a SUBTABLE",
        items: {
          moves: [
            move(
              { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
              { toRow: 3, toColumn: 2 },
            ),
          ],
        },
        message:
          'moves[0]: only elements of the SUBTABLE "items" can be put in it',
      },
      {
        description: "a field of a SUBTABLE into a new row",
        items: {
          moves: [
            move(
              { row: 3, column: 0, type: "NUMBER", code: "price" },
              { toRow: 0, toNewRow: "n1", toType: "ROW" },
            ),
          ],
        },
        message:
          'moves[0]: elements in the SUBTABLE "items" can only be moved within it',
      },
      {
        description: "the same element twice",
        items: {
          moves: [
            move(
              { row: 0, column: 0, type: "LABEL" },
              { toRow: 1, toColumn: 1 },
            ),
            move(
              { row: 0, column: 0, type: "LABEL" },
              { toRow: 1, toColumn: 0, toType: "SPACER" },
            ),
          ],
        },
        message:
          "moves[1]: the element is already removed or moved by moves[0]",
      },
      {
        description: "an element that is removed",
        items: {
          removes: [remove({ row: 0, column: 0, type: "LABEL" })],
          moves: [
            move(
              { row: 0, column: 0, type: "LABEL" },
              { toRow: 1, toColumn: 1 },
            ),
          ],
        },
        message:
          "moves[0]: the element is already removed or moved by removes[0]",
      },
    ])("rejects $description", async ({ items, message }) => {
      await expectRejected(items, message);
    });
  });

  describe("rowMoves", () => {
    it("moves a SUBTABLE before the first row", async () => {
      await callPatch({
        rowMoves: [
          rowMove(
            { row: 3, type: "SUBTABLE", code: "items" },
            { toRow: 0, toType: "ROW" },
          ),
        ],
      });

      expect(writtenLayout().map((row: { type: string }) => row.type)).toEqual([
        "SUBTABLE",
        "ROW",
        "ROW",
        "ROW",
        "GROUP",
        "ROW",
      ]);
    });

    it("moves a GROUP with its rows to the end", async () => {
      await callPatch({
        rowMoves: [
          rowMove({ row: 4, type: "GROUP", code: "details" }, { toRow: 6 }),
        ],
      });

      const layout = writtenLayout();
      expect(layout[5]).toEqual(currentLayout()[4]);
      expect(layout[4].fields).toEqual([line]);
    });

    it("moves a ROW into a GROUP and another ROW out of it", async () => {
      await callPatch({
        rowMoves: [
          rowMove(
            { row: 1, type: "ROW" },
            { toGroup: "details", toRow: 0, toType: "ROW" },
          ),
          rowMove({ group: "details", row: 0, type: "ROW" }, { toRow: 6 }),
        ],
      });

      const layout = writtenLayout();
      expect(layout[3].layout).toEqual([{ type: "ROW", fields: [tab] }]);
      expect(layout[5].fields).toEqual([notesLabel, notesSpacer]);
    });

    it("carries the changes to the elements of a moved row", async () => {
      await callPatch({
        updates: [
          update({ row: 1, column: 0, type: "SPACER" }, { height: "5" }),
        ],
        adds: [add("HR", {}, { toRow: 1, toColumn: 1 })],
        rowMoves: [rowMove({ row: 1, type: "ROW" }, { toRow: 6 })],
      });

      expect(writtenLayout()[5].fields).toEqual([
        { ...tab, size: { width: "744", height: "5" } },
        { type: "HR" },
      ]);
    });

    it.each([
      {
        description: "a GROUP into a GROUP",
        item: rowMove(
          { row: 4, type: "GROUP", code: "details" },
          { toGroup: "details", toRow: 0, toType: "ROW" },
        ),
        message: "rowMoves[0]: a GROUP cannot be put inside a GROUP",
      },
      {
        description: "a SUBTABLE into a GROUP",
        item: rowMove(
          { row: 3, type: "SUBTABLE", code: "items" },
          { toGroup: "details", toRow: 1 },
        ),
        message: "rowMoves[0]: a SUBTABLE cannot be put inside a GROUP",
      },
      {
        description: "a row that does not match",
        item: rowMove({ row: 3, type: "ROW" }, { toRow: 0, toType: "ROW" }),
        message:
          'rowMoves[0]: the row at row 3 is SUBTABLE "items", not ROW ""',
      },
      {
        description: "a destination that does not match",
        item: rowMove({ row: 1, type: "ROW" }, { toRow: 3, toType: "ROW" }),
        message:
          'rowMoves[0]: the destination row 3 is SUBTABLE "items", not ROW ""',
      },
      {
        description: "a destination beyond the end",
        item: rowMove({ row: 1, type: "ROW" }, { toRow: 7 }),
        message: "rowMoves[0]: toRow 7 is out of range (the layout has 6 rows)",
      },
    ])("rejects $description", async ({ item, message }) => {
      await expectRejected({ rowMoves: [item] }, message);
    });

    it("rejects the same row twice", async () => {
      await expectRejected(
        {
          rowMoves: [
            rowMove({ row: 1, type: "ROW" }, { toRow: 0, toType: "ROW" }),
            rowMove({ row: 1, type: "ROW" }, { toRow: 6 }),
          ],
        },
        "rowMoves[1]: the row is already moved by rowMoves[0]",
      );
    });
  });

  describe("new rows", () => {
    it("puts added and moved elements with the same toNewRow in one new row", async () => {
      await callPatch({
        adds: [
          add(
            "LABEL",
            { label: "<b>Name</b>" },
            { toRow: 2, toColumn: 0, toNewRow: "n1", toType: "ROW" },
          ),
        ],
        moves: [
          move(
            { row: 0, column: 1, type: "SINGLE_LINE_TEXT", code: "name" },
            { toRow: 2, toColumn: 1, toNewRow: "n1", toType: "ROW" },
          ),
        ],
      });

      const layout = writtenLayout();
      expect(layout[2]).toEqual({
        type: "ROW",
        fields: [{ type: "LABEL", label: "<b>Name</b>" }, name],
      });
      expect(layout[3].fields).toEqual([memo, related]);
    });

    it("adds a new row at the end of a GROUP", async () => {
      await callPatch({
        adds: [
          add(
            "HR",
            {},
            { toGroup: "details", toRow: 1, toColumn: 0, toNewRow: "n1" },
          ),
        ],
      });

      expect(writtenLayout()[4].layout).toEqual([
        { type: "ROW", fields: [notesLabel, notesSpacer] },
        { type: "ROW", fields: [{ type: "HR" }] },
      ]);
    });

    it("puts moved rows before new rows, and new rows in the order their names first appear", async () => {
      await callPatch({
        adds: [add("HR", {}, { toRow: 0, toNewRow: "added", toType: "ROW" })],
        moves: [
          move(
            { row: 0, column: 0, type: "LABEL" },
            { toRow: 0, toNewRow: "moved", toType: "ROW" },
          ),
        ],
        rowMoves: [
          rowMove({ row: 5, type: "ROW" }, { toRow: 0, toType: "ROW" }),
        ],
      });

      expect(writtenLayout().slice(0, 4)).toEqual([
        { type: "ROW", fields: [line] },
        { type: "ROW", fields: [basicLabel] },
        { type: "ROW", fields: [{ type: "HR" }] },
        { type: "ROW", fields: [name] },
      ]);
    });

    it.each([
      {
        description: "another destination for the same name",
        items: {
          adds: [
            add(
              "HR",
              {},
              { toRow: 0, toColumn: 0, toNewRow: "n1", toType: "ROW" },
            ),
            add(
              "HR",
              {},
              { toRow: 1, toColumn: 1, toNewRow: "n1", toType: "ROW" },
            ),
          ],
        },
        message:
          'adds[1]: the new row "n1" has another destination in another item; give the same toGroup, toRow, toType and toCode',
      },
      {
        description: "a column used twice",
        items: {
          adds: [
            add("HR", {}, { toRow: 0, toNewRow: "n1", toType: "ROW" }),
            add("HR", {}, { toRow: 0, toNewRow: "n1", toType: "ROW" }),
          ],
        },
        message: 'adds[1]: toColumn 0 of the new row "n1" is already used',
      },
      {
        description: "a gap in the columns",
        items: {
          adds: [
            add(
              "HR",
              {},
              { toRow: 0, toColumn: 0, toNewRow: "n1", toType: "ROW" },
            ),
            add(
              "HR",
              {},
              { toRow: 0, toColumn: 2, toNewRow: "n1", toType: "ROW" },
            ),
          ],
        },
        message:
          'the new row "n1" has toColumn 0, 2; number its elements 0, 1, 2, ... without gaps',
      },
      {
        description: "a destination row that does not match",
        items: {
          adds: [add("HR", {}, { toRow: 3, toNewRow: "n1", toType: "ROW" })],
        },
        message:
          'adds[0]: the destination row 3 is SUBTABLE "items", not ROW ""',
      },
    ])("rejects $description", async ({ items, message }) => {
      await expectRejected(items, message);
    });
  });

  describe("element IDs", () => {
    it.each([
      {
        description: "an update",
        items: {
          updates: [
            update({ row: 0, column: 0, type: "LABEL" }, { elementId: "tab" }),
          ],
        },
        message: 'updates[0]: elementId "tab" is used by another element',
      },
      {
        description: "an add",
        items: {
          adds: [
            add("HR", { elementId: "line" }, { toRow: 0, toType: "LABEL" }),
          ],
        },
        message: 'adds[0]: elementId "line" is used by another element',
      },
    ])(
      "rejects an element ID already used, given by $description",
      async ({ items, message }) => {
        await expectRejected(items, message);
      },
    );

    it("reports a duplicate element ID together with errors of other items", async () => {
      await expectRejected(
        {
          updates: [
            update({ row: 9, column: 0, type: "LABEL" }, { label: "x" }),
          ],
          adds: [
            add("HR", { elementId: "tab" }, { toRow: 0, toType: "LABEL" }),
          ],
        },
        "Nothing was changed because of the following errors:\n" +
          "updates[0]: row 9 is out of range (the layout has 6 rows)\n" +
          'adds[0]: elementId "tab" is used by another element',
      );
    });

    it("accepts element IDs that become unique by the same call", async () => {
      await callPatch({
        updates: [
          update({ row: 1, column: 0, type: "SPACER" }, { elementId: "gap" }),
          update({ row: 0, column: 0, type: "LABEL" }, { elementId: "tab" }),
        ],
      });

      expect(mockUpdateFormLayout).toHaveBeenCalledTimes(1);
    });
  });

  describe("API errors", () => {
    it("passes on a failure to read the layout", async () => {
      mockGetFormLayout.mockRejectedValueOnce(new Error("read failed"));

      await expectRejected(
        {
          updates: [
            update({ row: 1, column: 0, type: "SPACER" }, { height: "1" }),
          ],
        },
        "read failed",
      );
    });

    it("passes on a failure to write the layout", async () => {
      mockUpdateFormLayout.mockRejectedValueOnce(new Error("write failed"));

      await expect(
        callPatch({
          updates: [
            update({ row: 1, column: 0, type: "SPACER" }, { height: "1" }),
          ],
        }),
      ).rejects.toThrow("write failed");
    });
  });
});
