import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { updateRecords } from "../update-records.js";
import { z } from "zod";
import {
  createMockClient,
  mockToolCallbackOptions,
  mockKintoneConfig,
} from "../../../../__tests__/utils.js";

// Mock functions for the API calls
const mockUpdateRecords = vi.fn();
const mockGetRecords = vi.fn();

const field = (
  fieldCode: string,
  type: string,
  value: string,
  record = "1",
) => ({ record, fieldCode, type, value });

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

const setUpClient = () => {
  const mockClient = createMockClient();
  mockClient.record.updateRecords = mockUpdateRecords;
  mockClient.record.getRecords = mockGetRecords;
  return mockClient;
};

describe("update-records tool", () => {
  const originalEnv = process.env;

  beforeEach(async () => {
    vi.clearAllMocks();
    // Set up environment variables for testing
    process.env = {
      ...originalEnv,
      ...mockKintoneConfig,
    };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("tool configuration", () => {
    it("should have correct name", () => {
      expect(updateRecords.name).toBe("kintone-update-records");
    });

    it("should have correct description", () => {
      expect(updateRecords.config.description).toBe(
        "Update multiple records in a kintone app. List the records with their revisions in records, and give the values to change as items of fields (outside SUBTABLEs), and rows, tableCells, and deleteRows (SUBTABLE rows and cells) that point at the record ID. Every item is an object of strings with one value. Leave out fields you do not change. SUBTABLE rows you do not delete in deleteRows are kept, unless the SUBTABLE is emptied in fields. Use kintone-get-form-fields tool first to discover available field codes and their types, and kintone-get-records for the row IDs. Note: Some fields cannot be updated (LOOKUP copies, STATUS, CATEGORY, CALC, ASSIGNEE, FILE, auto-calculated fields).",
      );
    });

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const inputSchema = z.object(updateRecords.config.inputSchema!);

    describe("input schema validation", () => {
      it("accepts records with fields, rows, cells, and deleted rows", () => {
        expect(() =>
          inputSchema.parse({
            app: "123",
            records: [
              { record: "1", revision: "-1" },
              { record: "2", revision: "3" },
            ],
            fields: [field("tags", "CHECK_BOX", "", "2")],
            rows: [row("items", "n1")],
            tableCells: [cell("items", "101", "qty", "NUMBER", "9")],
            deleteRows: [row("items", "102")],
          }),
        ).not.toThrow();
      });

      it.each([
        { input: {}, description: "missing required app field" },
        {
          input: { app: "123", records: [] },
          description: "empty records array",
        },
        {
          input: { app: "123", records: [{ record: "a", revision: "-1" }] },
          description: "record that is not a record ID",
        },
        {
          input: {
            app: "123",
            records: [
              { record: "1", revision: "-1" },
              { record: "1", revision: "-1" },
            ],
          },
          description: "the same record twice",
        },
      ])("rejects $description", ({ input }) => {
        expect(() => inputSchema.parse(input)).toThrow();
      });

      // The advertised schema leaves the key optional, so the back half of
      // withoutAdvertisedRequired is what rejects it.
      it("tells what to pass when record is missing", () => {
        expect(
          inputSchema
            .safeParse({ app: "123", records: [{ revision: "-1" }] })
            .error?.issues.map(({ path, message }) => ({ path, message })),
        ).toEqual([
          {
            path: ["records", 0, "record"],
            message:
              'Required. Pass the ID of the record to update, such as "1"',
          },
        ]);
      });

      // "05" would pass the duplicate check next to "5" and send record 5
      // twice, once with every row of the SUBTABLE removed.
      it("rejects a record ID with leading zeros", () => {
        expect(
          inputSchema
            .safeParse({
              app: "123",
              records: [
                { record: "5", revision: "-1" },
                { record: "05", revision: "-1" },
              ],
              rows: [row("items", "n1", "5")],
              fields: [field("items", "SUBTABLE", "", "05")],
            })
            .error?.issues.map(({ path, message }) => ({ path, message })),
        ).toEqual([
          {
            path: ["records", 1, "record"],
            message:
              "record must be a record ID (numeric value as string) without leading zeros",
          },
        ]);
      });
    });

    // An item in the shape before flat lists would otherwise lose its values
    // and update nothing.
    it("rejects a record item with field values in it", () => {
      expect(
        inputSchema
          .safeParse({
            app: "123",
            records: [{ record: "1", revision: "-1", title: { value: "x" } }],
          })
          .error?.issues.map(({ path, message }) => ({ path, message })),
      ).toEqual([
        {
          path: ["records", 0],
          message:
            'Unknown key "title". An item of records takes only record and revision. Give the values in fields, rows, tableCells, and deleteRows',
        },
      ]);
    });

    describe("revision validation", () => {
      const parseRevision = (record: object) =>
        inputSchema.safeParse({
          app: "123",
          records: [{ record: "1", ...record }],
          fields: [field("title", "SINGLE_LINE_TEXT", "x")],
        });

      it.each(["-1", "0", "12"])("accepts %j", (revision) => {
        expect(parseRevision({ revision }).success).toBe(true);
      });

      it("tells how to skip revision validation when revision is missing", () => {
        const result = parseRevision({});

        expect(result.error?.issues).toEqual([
          expect.objectContaining({
            path: ["records", 0, "revision"],
            message: 'Required. Pass "-1" to skip revision validation',
          }),
        ]);
      });

      it.each(["", "abc", "-2", "1.5", " 1"])(
        "rejects %j with how to write a revision",
        (revision) => {
          const result = parseRevision({ revision });

          expect(result.error?.issues).toEqual([
            expect.objectContaining({
              path: ["records", 0, "revision"],
              message:
                'revision must be "-1" or a revision number such as "3". Specify "-1" to skip revision validation',
            }),
          ]);
        },
      );
    });

    describe("advertised input schema", () => {
      // tools/list renders the input side of the schema.
      const advertised = z.toJSONSchema(inputSchema, { io: "input" });
      const recordItem = z
        .looseObject({
          properties: z.object({
            revision: z.record(z.string(), z.unknown()),
          }),
        })
        .parse(
          z.object({ items: z.unknown() }).parse(advertised.properties?.records)
            .items,
        );

      it("does not advertise the revision pattern", () => {
        expect(recordItem.properties.revision).not.toHaveProperty("pattern");
      });

      it("does not advertise required keys of records", () => {
        expect(recordItem).not.toHaveProperty("required");
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const outputSchema = z.object(updateRecords.config.outputSchema!);

    describe("output schema validation with valid outputs", () => {
      it.each([
        {
          output: {
            records: [
              { id: "1", revision: "2" },
              { id: "2", revision: "1" },
            ],
          },
          description: "basic output with multiple records",
        },
        {
          output: {
            records: [{ id: "123", revision: "5" }],
          },
          description: "single record output",
        },
        {
          output: {
            records: [],
          },
          description: "empty records array (edge case)",
        },
      ])("accepts $description", ({ output }) => {
        expect(() => outputSchema.parse(output)).not.toThrow();
      });
    });

    describe("output schema validation with invalid outputs", () => {
      it.each([
        {
          output: {},
          description: "missing required records field",
        },
        {
          output: { records: null },
          description: "records as null",
        },
        {
          output: { records: [{ id: 1, revision: "2" }] },
          description: "id as number",
        },
        {
          output: { records: [{ id: "1" }] },
          description: "missing revision field",
        },
      ])("rejects $description", ({ output }) => {
        expect(() => outputSchema.parse(output)).toThrow();
      });
    });
  });

  describe("callback function", () => {
    it("should update fields without reading the records", async () => {
      const mockResponse = {
        records: [
          { id: "1", revision: "2" },
          { id: "2", revision: "4" },
        ],
      };
      mockUpdateRecords.mockResolvedValueOnce(mockResponse);
      const mockClient = setUpClient();

      const result = await updateRecords.callback(
        {
          app: "123",
          records: [
            { record: "1", revision: "-1" },
            { record: "2", revision: "3" },
          ],
          fields: [
            field("title", "SINGLE_LINE_TEXT", "Updated", "1"),
            field("tags", "CHECK_BOX", "", "2"),
            field("due", "DATE", "", "2"),
          ],
        },
        mockToolCallbackOptions(mockClient),
      );

      expect(mockGetRecords).not.toHaveBeenCalled();
      expect(mockUpdateRecords).toHaveBeenCalledWith({
        app: "123",
        records: [
          { id: "1", revision: "-1", record: { title: { value: "Updated" } } },
          {
            id: "2",
            revision: "3",
            record: { tags: { value: [] }, due: { value: null } },
          },
        ],
        upsert: false,
      });
      expect(result.structuredContent).toEqual(mockResponse);
      expect(result.content).toEqual([
        {
          type: "text",
          text: JSON.stringify(mockResponse, null, 2),
        },
      ]);
    });

    it("should keep the current rows that are not deleted", async () => {
      mockGetRecords.mockResolvedValueOnce({
        records: [
          {
            $id: { type: "__ID__", value: "1" },
            $revision: { type: "__REVISION__", value: "5" },
            items: {
              type: "SUBTABLE",
              value: [
                { id: "101", value: {} },
                { id: "102", value: {} },
                { id: "103", value: {} },
              ],
            },
          },
        ],
      });
      mockUpdateRecords.mockResolvedValueOnce({
        records: [{ id: "1", revision: "6" }],
      });
      const mockClient = setUpClient();

      await updateRecords.callback(
        {
          app: "123",
          records: [{ record: "1", revision: "-1" }],
          rows: [row("items", "n1")],
          tableCells: [
            cell("items", "101", "qty", "NUMBER", "9"),
            cell("items", "n1", "item_name", "SINGLE_LINE_TEXT", "new"),
          ],
          deleteRows: [row("items", "102")],
        },
        mockToolCallbackOptions(mockClient),
      );

      expect(mockGetRecords).toHaveBeenCalledWith({
        app: "123",
        query: '$id in ("1")',
        fields: ["$id", "$revision", "items"],
      });
      expect(mockUpdateRecords).toHaveBeenCalledWith({
        app: "123",
        records: [
          {
            id: "1",
            revision: "5",
            record: {
              items: {
                value: [
                  { id: "101", value: { qty: { value: "9" } } },
                  { id: "103", value: {} },
                  { value: { item_name: { value: "new" } } },
                ],
              },
            },
          },
        ],
        upsert: false,
      });
    });

    it.each([
      {
        description: "a record that is not found",
        records: [],
        message: 'Records "1" are not found in the app',
      },
      {
        description: "a field that is not a SUBTABLE",
        records: [
          {
            $id: { type: "__ID__", value: "1" },
            $revision: { type: "__REVISION__", value: "5" },
            items: { type: "SINGLE_LINE_TEXT", value: "x" },
          },
        ],
        message: '"items" is not a SUBTABLE of the app, or it cannot be viewed',
      },
      {
        description: "a SUBTABLE that cannot be viewed",
        records: [
          {
            $id: { type: "__ID__", value: "1" },
            $revision: { type: "__REVISION__", value: "5" },
          },
        ],
        message: '"items" is not a SUBTABLE of the app, or it cannot be viewed',
      },
    ])(
      "should reject $description before updating",
      async ({ records, message }) => {
        mockGetRecords.mockResolvedValueOnce({ records });
        const mockClient = setUpClient();

        await expect(
          updateRecords.callback(
            {
              app: "123",
              records: [{ record: "1", revision: "-1" }],
              deleteRows: [row("items", "101")],
            },
            mockToolCallbackOptions(mockClient),
          ),
        ).rejects.toThrow(message);
        expect(mockUpdateRecords).not.toHaveBeenCalled();
      },
    );

    it("should reject lists that do not match before reading the records", async () => {
      const mockClient = setUpClient();

      await expect(
        updateRecords.callback(
          {
            app: "123",
            records: [{ record: "1", revision: "-1" }],
            tableCells: [cell("items", "n1", "qty", "NUMBER", "1")],
          },
          mockToolCallbackOptions(mockClient),
        ),
      ).rejects.toThrow(
        'tableCells[0].row "n1" of "items" is not in rows. List every new row in rows',
      );
      expect(mockGetRecords).not.toHaveBeenCalled();
      expect(mockUpdateRecords).not.toHaveBeenCalled();
    });

    it("should reject a revision that differs from the record read", async () => {
      mockGetRecords.mockResolvedValueOnce({
        records: [
          {
            $id: { type: "__ID__", value: "1" },
            $revision: { type: "__REVISION__", value: "5" },
            items: { type: "SUBTABLE", value: [{ id: "101", value: {} }] },
          },
        ],
      });
      const mockClient = setUpClient();

      await expect(
        updateRecords.callback(
          {
            app: "123",
            records: [{ record: "1", revision: "4" }],
            deleteRows: [row("items", "101")],
          },
          mockToolCallbackOptions(mockClient),
        ),
      ).rejects.toThrow(
        'records[0].revision "4" does not match the current revision "5" of record "1"',
      );
      expect(mockUpdateRecords).not.toHaveBeenCalled();
    });

    it("should handle API errors properly", async () => {
      const mockError = new Error("API Error: Record not found");
      mockUpdateRecords.mockRejectedValueOnce(mockError);
      const mockClient = setUpClient();

      await expect(
        updateRecords.callback(
          {
            app: "123",
            records: [{ record: "999", revision: "-1" }],
            fields: [field("title", "SINGLE_LINE_TEXT", "x", "999")],
          },
          mockToolCallbackOptions(mockClient),
        ),
      ).rejects.toThrow("API Error: Record not found");
    });
  });
});
