import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { addRecords } from "../add-records.js";
import { z } from "zod";
import {
  createMockClient,
  mockKintoneConfig,
} from "../../../../__tests__/utils.js";

// Mock function for addRecords API call
const mockAddRecords = vi.fn();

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

describe("add-records tool", () => {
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
      expect(addRecords.name).toBe("kintone-add-records");
    });

    it("should have correct description", () => {
      expect(addRecords.config.description).toBe(
        "Add multiple records to a kintone app. Name each record in records, and give its values as items of fields (outside SUBTABLEs), rows, and tableCells (SUBTABLE rows and cells) that point at the record by name. Every item is an object of strings with one value. Leave out fields you do not set. Use kintone-get-form-fields tool first to discover available field codes and their types. Note: Some fields cannot be registered (LOOKUP copies, STATUS, CATEGORY, CALC, ASSIGNEE, auto-calculated fields, FILE).",
      );
    });

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const inputSchema = z.object(addRecords.config.inputSchema!);

    describe("input schema validation with valid inputs", () => {
      it.each([
        {
          input: {
            app: "123",
            records: [{ record: "1" }],
            fields: [field("title", "SINGLE_LINE_TEXT", "Test Record")],
          },
          description: "single record with a text field",
        },
        {
          input: {
            app: "123",
            records: [{ record: "1" }, { record: "2" }],
            fields: [
              field("title", "SINGLE_LINE_TEXT", "Record 1", "1"),
              field("tags", "CHECK_BOX", "a", "2"),
              field("owner", "USER_SELECT", "user1", "2"),
            ],
          },
          description: "records with different kinds of fields",
        },
        {
          input: {
            app: "123",
            records: [{ record: "1" }],
            fields: [],
            rows: [row("items", "n1")],
            tableCells: [cell("items", "n1", "qty", "NUMBER", "3")],
          },
          description: "record with a SUBTABLE row and an empty list",
        },
        {
          input: { app: "123", records: [{ record: "1" }] },
          description: "record with default values only",
        },
      ])("accepts $description", ({ input }) => {
        expect(() => inputSchema.parse(input)).not.toThrow();
      });
    });

    describe("input schema validation with invalid inputs", () => {
      it.each([
        { input: {}, description: "missing required app field" },
        { input: { app: 123 }, description: "app as number" },
        {
          input: { app: "123" },
          description: "missing required records field",
        },
        {
          input: { app: "123", records: [] },
          description: "empty records array",
        },
        {
          input: {
            app: "123",
            records: Array.from({ length: 101 }, (_, index) => ({
              record: String(index),
            })),
          },
          description: "too many records (over 100)",
        },
        {
          input: { app: "123", records: [{ record: "" }] },
          description: "record without a name",
        },
        {
          input: { app: "123", records: [{ record: "1" }, { record: "1" }] },
          description: "records with the same name",
        },
        {
          input: {
            app: "123",
            records: [{ record: "1" }],
            fields: [{ record: "1", fieldCode: "tags", value: ["a"] }],
          },
          description: "field item with an array value and no type",
        },
      ])("rejects $description", ({ input }) => {
        expect(() => inputSchema.parse(input)).toThrow();
      });

      // The advertised schema leaves the key optional, so the back half of
      // withoutAdvertisedRequired is what rejects it.
      it("rejects a record item without record", () => {
        expect(
          inputSchema
            .safeParse({ app: "123", records: [{}] })
            .error?.issues.map(({ path, message }) => ({ path, message })),
        ).toEqual([
          {
            path: ["records", 0, "record"],
            message: 'Required. Pass a name for the record, such as "1"',
          },
        ]);
      });
    });

    // An item in the shape before flat lists would otherwise lose its values
    // and add a record with the default values.
    it("rejects a record item with field values in it", () => {
      expect(
        inputSchema
          .safeParse({
            app: "1",
            records: [{ record: "1", title: { value: "x" } }],
          })
          .error?.issues.map(({ path, message }) => ({ path, message })),
      ).toEqual([
        {
          path: ["records", 0],
          message:
            'Unknown key "title". An item of records takes only record. Give the values in fields, rows, and tableCells',
        },
      ]);
    });

    describe("advertised input schema", () => {
      // tools/list renders the input side of the schema.
      const advertised = z
        .object({
          required: z.array(z.string()),
          properties: z.object({
            records: z.object({ items: z.looseObject({}) }),
          }),
        })
        .parse(z.toJSONSchema(inputSchema, { io: "input" }));

      it("requires only app and records at the top level", () => {
        expect(advertised.required).toEqual(["app", "records"]);
      });

      it("does not advertise required keys of records", () => {
        expect(advertised.properties.records.items).not.toHaveProperty(
          "required",
        );
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const outputSchema = z.object(addRecords.config.outputSchema!);

    describe("output schema validation with valid outputs", () => {
      it.each([
        {
          output: {
            ids: ["1", "2"],
            revisions: ["1", "1"],
          },
          description: "basic output with multiple records",
        },
        {
          output: {
            ids: ["123"],
            revisions: ["1"],
          },
          description: "single record output",
        },
        {
          output: {
            ids: [],
            revisions: [],
          },
          description: "empty arrays (edge case)",
        },
      ])("accepts $description", ({ output }) => {
        expect(() => outputSchema.parse(output)).not.toThrow();
      });
    });

    describe("output schema validation with invalid outputs", () => {
      it.each([
        {
          output: {},
          description: "missing required fields",
        },
        {
          output: { ids: null },
          description: "ids as null",
        },
        {
          output: { ids: ["1"], revisions: null },
          description: "revisions as null",
        },
        {
          output: { ids: "1", revisions: ["1"] },
          description: "ids as string",
        },
        {
          output: { ids: [1], revisions: ["1"] },
          description: "ids array containing number",
        },
        {
          output: { ids: ["1"], revisions: [1] },
          description: "revisions array containing number",
        },
      ])("rejects $description", ({ output }) => {
        expect(() => outputSchema.parse(output)).toThrow();
      });
    });
  });

  describe("callback function", () => {
    it("should send records keyed by field code and return formatted response", async () => {
      const mockResponse = {
        ids: ["123", "124", "125"],
        revisions: ["1", "1", "1"],
      };

      mockAddRecords.mockResolvedValueOnce(mockResponse);

      const mockClient = createMockClient();
      mockClient.record.addRecords = mockAddRecords;

      const result = await addRecords.callback(
        {
          app: "456",
          records: [{ record: "1" }, { record: "2" }, { record: "3" }],
          fields: [
            field("title", "SINGLE_LINE_TEXT", "Record 1", "1"),
            field("number_field", "NUMBER", "100", "1"),
            field("creator", "CREATOR", "user1", "1"),
            field("multi_select", "MULTI_SELECT", "option1", "2"),
            field("multi_select", "MULTI_SELECT", "option2", "2"),
            field("user_field", "USER_SELECT", "user2", "2"),
          ],
          rows: [
            row("subtable_field", "n1", "2"),
            row("subtable_field", "n2", "2"),
          ],
          tableCells: [
            cell(
              "subtable_field",
              "n2",
              "sub_text",
              "SINGLE_LINE_TEXT",
              "second",
              "2",
            ),
            cell(
              "subtable_field",
              "n1",
              "sub_text",
              "SINGLE_LINE_TEXT",
              "first",
              "2",
            ),
            cell("subtable_field", "n1", "sub_number", "NUMBER", "10", "2"),
          ],
        },
        { client: mockClient },
      );

      expect(mockAddRecords).toHaveBeenCalledOnce();
      expect(mockAddRecords).toHaveBeenCalledWith({
        app: "456",
        records: [
          {
            title: { value: "Record 1" },
            number_field: { value: "100" },
            creator: { value: { code: "user1" } },
          },
          {
            multi_select: { value: ["option1", "option2"] },
            user_field: { value: [{ code: "user2" }] },
            subtable_field: {
              value: [
                {
                  value: {
                    sub_text: { value: "first" },
                    sub_number: { value: "10" },
                  },
                },
                { value: { sub_text: { value: "second" } } },
              ],
            },
          },
          {},
        ],
      });
      expect(result.structuredContent).toEqual(mockResponse);
      expect(result.content).toEqual([
        {
          type: "text",
          text: JSON.stringify(mockResponse, null, 2),
        },
      ]);
    });

    it("should reject an item that points at a record not listed", async () => {
      const mockClient = createMockClient();
      mockClient.record.addRecords = mockAddRecords;

      await expect(
        addRecords.callback(
          {
            app: "123",
            records: [{ record: "1" }],
            fields: [field("title", "SINGLE_LINE_TEXT", "x", "2")],
          },
          { client: mockClient },
        ),
      ).rejects.toThrow('fields[0].record "2" is not in records');
      expect(mockAddRecords).not.toHaveBeenCalled();
    });

    it("should handle API errors properly", async () => {
      const mockError = new Error("API Error: Invalid field value");
      mockAddRecords.mockRejectedValueOnce(mockError);

      const mockClient = createMockClient();
      mockClient.record.addRecords = mockAddRecords;

      await expect(
        addRecords.callback(
          {
            app: "123",
            records: [{ record: "1" }],
            fields: [field("invalid_field", "SINGLE_LINE_TEXT", "test")],
          },
          { client: mockClient },
        ),
      ).rejects.toThrow("API Error: Invalid field value");
    });
  });
});
