import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../index.js";
import { inputSchemaOf } from "../input-schema.js";
import { createTool } from "../../tools/factory.js";
import { mockKintoneConfig } from "../../__tests__/utils.js";

const mockAddRecords = vi.fn();
const mockGetRecords = vi.fn();
const mockUpdateRecords = vi.fn();
vi.mock("@kintone/rest-api-client", () => ({
  KintoneRestAPIClient: class {
    record = {
      addRecords: mockAddRecords,
      getRecords: mockGetRecords,
      updateRecords: mockUpdateRecords,
    };
  },
}));

const toolWith = (rejectUnknownKeys?: boolean) =>
  createTool(
    "test-tool",
    {
      title: "Test",
      description: "Test",
      inputSchema: { app: z.string(), records: z.array(z.string()) },
      outputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      ...(rejectUnknownKeys === undefined ? {} : { rejectUnknownKeys }),
    },
    () => ({ content: [] }),
  );

// The SDK wraps a raw shape in z.object and uses an object schema as it is.
const issuesOf = (schema: ReturnType<typeof inputSchemaOf>, input: object) =>
  (schema instanceof z.ZodObject ? schema : z.object(schema))
    .safeParse(input)
    .error?.issues.map(({ path, message }) => ({ path, message }));

describe("inputSchemaOf", () => {
  it.each([undefined, false])(
    "drops unknown keys when rejectUnknownKeys is %s",
    (rejectUnknownKeys) => {
      const tool = toolWith(rejectUnknownKeys);
      expect(inputSchemaOf(tool)).toBe(tool.config.inputSchema);
      expect(
        issuesOf(inputSchemaOf(tool), { app: "1", records: [], fields: [] }),
      ).toBeUndefined();
    },
  );

  it("rejects unknown keys and names the keys the tool takes", () => {
    expect(
      issuesOf(inputSchemaOf(toolWith(true)), {
        app: "1",
        records: [],
        fieldValues: [],
        fields: [],
      }),
    ).toEqual([
      {
        path: [],
        message:
          'Unknown keys "fieldValues" and "fields". The tool takes only app and records',
      },
    ]);
  });
});

describe.each([
  {
    name: "kintone-add-records",
    args: {
      app: "1",
      records: [{ record: "1" }],
      fieldValues: [
        {
          record: "1",
          fieldCode: "title",
          type: "SINGLE_LINE_TEXT",
          value: "x",
        },
      ],
    },
    message:
      'Unknown key "fieldValues". The tool takes only app, records, fields, rows, and tableCells',
  },
  {
    name: "kintone-update-records",
    args: {
      app: "1",
      records: [{ record: "1", revision: "-1" }],
      fields: [
        {
          record: "1",
          fieldCode: "title",
          type: "SINGLE_LINE_TEXT",
          value: "x",
        },
      ],
      deletedRows: [{ record: "1", table: "items", row: "101" }],
    },
    message:
      'Unknown key "deletedRows". The tool takes only app, records, fields, rows, tableCells, and deleteRows',
  },
])("$name", ({ name, args, message }) => {
  it("rejects a misspelled list instead of dropping it", async () => {
    const server = createServer({
      name: "test-server",
      version: "0.0.0",
      config: {
        clientConfig: mockKintoneConfig,
        fileConfig: {},
        toolConditionConfig: { isApiTokenAuth: false },
      },
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "0.0.0" });
    await Promise.all([
      client.connect(clientTransport),
      server.connect(serverTransport),
    ]);

    try {
      const result = await client.callTool({ name, arguments: args });
      expect(result).toMatchObject({
        isError: true,
        content: [{ type: "text", text: expect.stringContaining(message) }],
      });
      expect(mockAddRecords).not.toHaveBeenCalled();
      expect(mockGetRecords).not.toHaveBeenCalled();
      expect(mockUpdateRecords).not.toHaveBeenCalled();
    } finally {
      await client.close();
      await server.close();
    }
  });
});
