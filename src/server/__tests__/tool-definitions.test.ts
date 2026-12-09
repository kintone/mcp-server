import { describe, expect, it } from "vitest";
import { z } from "zod";
import Ajv2020 from "ajv/dist/2020.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createServer } from "../index.js";
import { tools } from "../../tools/index.js";
import { mockKintoneConfig } from "../../__tests__/utils.js";
import type { McpServer as McpServerType } from "@modelcontextprotocol/sdk/server/mcp.js";

const JSON_SCHEMA_2020_12 = "https://json-schema.org/draft/2020-12/schema";

const listToolsOf = async (server: McpServerType) => {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-client", version: "0.0.0" });
  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);

  try {
    return (await client.listTools()).tools;
  } finally {
    await client.close();
    await server.close();
  }
};

const listTools = () =>
  listToolsOf(
    createServer({
      name: "test-server",
      version: "0.0.0",
      config: {
        clientConfig: mockKintoneConfig,
        fileConfig: {},
        toolConditionConfig: { isApiTokenAuth: false },
      },
    }),
  );

const listToolsBuiltBySdk = () => {
  const server = new McpServer({ name: "test-server", version: "0.0.0" });
  tools.forEach((tool) =>
    server.registerTool(tool.name, tool.config, () => ({ content: [] })),
  );
  return listToolsOf(server);
};

// SEP-1613 clients (Claude Cowork, Claude API) reject tools whose schema
// isn't 2020-12, and one invalid tool breaks every call in the session.
// https://github.com/kintone/mcp-server/issues/544
// https://github.com/kintone/mcp-server/issues/547
describe("tool schemas", () => {
  it("are declared as JSON Schema 2020-12", async () => {
    const advertised = await listTools();

    expect(advertised.length).toBeGreaterThan(0);
    expect(
      advertised.map((tool) => [
        tool.name,
        tool.inputSchema.$schema,
        tool.outputSchema?.$schema,
      ]),
    ).toEqual(
      advertised.map((tool) => [
        tool.name,
        JSON_SCHEMA_2020_12,
        JSON_SCHEMA_2020_12,
      ]),
    );
  });

  it("reject extra properties", async () => {
    const advertised = await listTools();

    // The input schemas say so because they are built from strict objects; the
    // output ones because Zod adds it for "io: output" on its own.
    expect(
      advertised.map((tool) => [
        tool.name,
        tool.inputSchema.additionalProperties,
        tool.outputSchema?.additionalProperties,
      ]),
    ).toEqual(advertised.map((tool) => [tool.name, false, false]));
  });

  it("keep every tool property the SDK advertises", async () => {
    const [ours, bySdk] = await Promise.all([
      listTools(),
      listToolsBuiltBySdk(),
    ]);

    // "execution" is dropped on purpose: an absent one means the same as the
    // "taskSupport: forbidden" the SDK fills in for tools without task support.
    const withoutSchemas = (tool: Record<string, unknown>) => {
      const { inputSchema, outputSchema, execution, ...rest } = tool;
      return rest;
    };

    expect(ours.map(withoutSchemas)).toEqual(bySdk.map(withoutSchemas));
  });

  // The SDK comparison above passes even when both sides drop the annotations.
  it("advertise all four annotation hints as booleans", async () => {
    const advertised = await listTools();

    expect(
      advertised.map((tool) => [
        tool.name,
        Object.entries(tool.annotations ?? {})
          .filter(([, value]) => typeof value === "boolean")
          .map(([key]) => key)
          .sort(),
      ]),
    ).toEqual(
      advertised.map((tool) => [
        tool.name,
        ["destructiveHint", "idempotentHint", "openWorldHint", "readOnlyHint"],
      ]),
    );
  });

  it("keep advertising minItems for the search query", async () => {
    const advertised = await listTools();

    const search = advertised.find((tool) => tool.name === "kintone-search");
    expect(search?.inputSchema.properties?.query.minItems).toBe(1);
  });

  // The revision format is only validated on tools/call; how clients treat
  // "pattern" in a tool schema has not been verified.
  it("advertise the update-statuses revision as a plain string", async () => {
    const advertised = await listTools();

    const updateStatuses = advertised.find(
      (tool) => tool.name === "kintone-update-statuses",
    );
    const records = updateStatuses?.inputSchema.properties?.records as {
      items: { properties: Record<string, Record<string, unknown>> };
    };
    const { description, ...revision } = records.items.properties.revision;

    expect(revision).toEqual({ type: "string" });
    expect(description).toEqual(expect.any(String));
  });

  it("advertise every branch type of the nullable search ids", async () => {
    // Wrapping a union in nullable() leaves the override with only "null",
    // so the ids are declared as a flat union; keep it that way.
    const advertised = await listTools();

    const search = advertised.find((tool) => tool.name === "kintone-search");
    const hits = search?.outputSchema?.properties?.hits as {
      items: { anyOf: Array<{ properties: Record<string, unknown> }> };
    };
    // Look the hit branch up by the key it carries so the assertion does not
    // depend on the order of the union.
    const propertiesOf = (key: string) => {
      const hit = hits.items.anyOf.find((branch) => key in branch.properties);
      return (
        hit?.properties[key] as {
          properties: Record<string, { type?: unknown }>;
        }
      ).properties;
    };

    expect(propertiesOf("record").spaceId.type).toEqual([
      "number",
      "string",
      "null",
    ]);
    expect(propertiesOf("threadComment").replyId.type).toEqual([
      "number",
      "string",
      "null",
    ]);
  });

  it("advertise the instructions kintone returns on each process status", async () => {
    // Every nested object rejects extra properties, so a status key kintone
    // returns but the schema lacks fails the client's output validation.
    const advertised = await listTools();

    const processManagement = advertised.find(
      (tool) => tool.name === "kintone-get-process-management",
    );
    const states = processManagement?.outputSchema?.properties?.states as {
      anyOf: Array<{
        type: string;
        additionalProperties?: {
          properties: Record<string, { type?: unknown }>;
          required: string[];
        };
      }>;
    };
    const state = states.anyOf.find(
      (branch) => branch.type === "object",
    )?.additionalProperties;

    expect(state?.properties.instructions?.type).toBe("string");
    // Some kintone environments do not return instructions yet.
    expect(state?.required).not.toContain("instructions");
  });

  it("declare a type for every top-level input property", async () => {
    // A property built only from oneOf/anyOf has no top-level "type", which
    // breaks clients that decide how to parse an argument from it.
    const advertised = await listTools();

    expect(
      advertised.flatMap((tool) => {
        const properties = tool.inputSchema.properties ?? {};
        return Object.entries(properties)
          .filter(([, propertySchema]) => !("type" in propertySchema))
          .map(([name]) => `${tool.name}: ${name}`);
      }),
    ).toEqual([]);
  });

  // See src/schema/without-advertised-required.ts. Only "items" and
  // "prefixItems" themselves are checked here; "required" nested further down
  // is left alone because the clients are only known to stall on the items of
  // a required array.
  it("never declare required directly on the items of a required array", async () => {
    const advertised = await listTools();

    expect(
      advertised.flatMap((tool) => {
        const required: string[] = tool.inputSchema.required ?? [];
        return Object.entries(tool.inputSchema.properties ?? {})
          .filter(([name]) => required.includes(name))
          .filter(([, property]) => {
            const { items, prefixItems = [] } = property as {
              items?: { required?: unknown };
              prefixItems?: Array<{ required?: unknown }>;
            };
            return [items, ...prefixItems].some(
              (item) => item?.required !== undefined,
            );
          })
          .map(([name]) => `${tool.name}: ${name}`);
      }),
    ).toEqual([]);
  });

  const arrays = [
    ["kintone-add-records", "records", { app: "1", records: [{}] }],
    ["kintone-update-records", "records", { app: "1", records: [{}] }],
    ["kintone-update-statuses", "records", { app: "1", records: [{}] }],
    ["kintone-deploy-app", "apps", { apps: [{}] }],
    [
      "kintone-add-space-from-template",
      "members",
      { id: "1", name: "space", members: [{ isAdmin: true }] },
    ],
    ["kintone-search", "query", { query: [{}] }],
  ] as const;

  // Dropping the item-level "required" must not be done by dropping the array
  // itself from "required", which would let a client omit the argument.
  it("keep arrays whose items hide required still required", async () => {
    const advertised = await listTools();

    expect(
      arrays.map(([toolName, property]) => {
        const tool = advertised.find(
          (candidate) => candidate.name === toolName,
        );
        return [
          toolName,
          tool?.inputSchema.required?.includes(property),
          (tool?.inputSchema.properties?.[property] as { type?: string })?.type,
        ];
      }),
    ).toEqual(arrays.map(([toolName]) => [toolName, true, "array"]));
  });

  it("still reject items missing a field they require", () => {
    expect(
      arrays.map(([toolName, , args]) => {
        const tool = tools.find((candidate) => candidate.name === toolName);
        return [
          toolName,
          z.object(tool?.config.inputSchema ?? {}).safeParse(args).success,
        ];
      }),
    ).toEqual(arrays.map(([toolName]) => [toolName, false]));
  });

  const optionalArrays = [
    ["kintone-patch-form-layout", "updates"],
    ["kintone-patch-form-layout", "adds"],
    ["kintone-patch-form-layout", "removes"],
    ["kintone-patch-form-layout", "moves"],
    ["kintone-patch-form-layout", "rowMoves"],
  ] as const;

  it("hide required on the items of optional arrays that hide it", async () => {
    const advertised = await listTools();

    expect(
      optionalArrays.map(([toolName, property]) => {
        const tool = advertised.find(
          (candidate) => candidate.name === toolName,
        );
        const schema = tool?.inputSchema.properties?.[property] as
          | { type?: string; items?: { required?: unknown } }
          | undefined;
        return [
          toolName,
          property,
          tool?.inputSchema.required?.includes(property),
          schema?.type,
          schema?.items?.required,
        ];
      }),
    ).toEqual(
      optionalArrays.map(([toolName, property]) => [
        toolName,
        property,
        false,
        "array",
        undefined,
      ]),
    );
  });

  it("still reject items of optional arrays missing a field they require", () => {
    expect(
      optionalArrays.map(([toolName, property]) => {
        const tool = tools.find((candidate) => candidate.name === toolName);
        return [
          toolName,
          property,
          z
            .object(tool?.config.inputSchema ?? {})
            .safeParse({ app: "1", revision: "1", [property]: [{}] }).success,
        ];
      }),
    ).toEqual(
      optionalArrays.map(([toolName, property]) => [toolName, property, false]),
    );
  });

  it("compile as JSON Schema 2020-12", async () => {
    const advertised = await listTools();

    const compile = (label: string, schema: unknown) => {
      try {
        new Ajv2020({ strict: false }).compile(schema as object);
        return [];
      } catch (e) {
        return [`${label}: ${(e as Error).message}`];
      }
    };

    expect(
      advertised.flatMap((tool) => [
        ...compile(`${tool.name} inputSchema`, tool.inputSchema),
        ...compile(`${tool.name} outputSchema`, tool.outputSchema),
      ]),
    ).toEqual([]);
  });
});
