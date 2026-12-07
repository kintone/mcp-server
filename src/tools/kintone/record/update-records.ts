import { z } from "zod";
import { createTool } from "../../factory.js";
import type { KintoneRestAPIClient } from "@kintone/rest-api-client";
import {
  itemSchema,
  tablesToRead,
  toUpdateRecords,
  updateRecordListsShape,
} from "../../../schema/record/index.js";
import type { CurrentRecord } from "../../../schema/record/index.js";
import type { KintoneToolCallback } from "../../types/tool.js";

const revisionSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined
        ? 'Required. Pass "-1" to skip revision validation'
        : undefined,
  })
  // Not .regex(): its pattern would be advertised in tools/list.
  .refine((revision) => /^(-1|\d+)$/.test(revision), {
    message:
      'revision must be "-1" or a revision number such as "3". Specify "-1" to skip revision validation',
  })
  .describe(
    'Required. Expected revision number (numeric value as string). The update fails if the current revision doesn\'t match. Specify "-1" to skip revision validation.',
  );

const updateRecordSchema = itemSchema(
  "records",
  {
    // updateKey指定は対象外
    record: z
      .string({
        error: (issue) =>
          issue.input === undefined
            ? 'Required. Pass the ID of the record to update, such as "1"'
            : undefined,
      })
      .describe("Record ID to update (numeric value as string)"),
    revision: revisionSchema,
  },
  "Give the values in fields, rows, tableCells, and deleteRows",
).superRefine(({ record }, ctx) => {
  // Record IDs are compared as strings, so "05" would not match "5".
  if (!/^(0|[1-9]\d*)$/.test(record)) {
    ctx.addIssue({
      code: "custom",
      message:
        "record must be a record ID (numeric value as string) without leading zeros",
      path: ["record"],
    });
  }
});

const inputSchema = {
  app: z
    .string()
    .describe(
      "The ID of the app to update records in (numeric value as string)",
    ),
  records: z
    .array(updateRecordSchema)
    .min(1)
    .max(100)
    .superRefine((records, ctx) => {
      records.forEach(({ record }, index) => {
        if (records.slice(0, index).some((other) => other.record === record)) {
          ctx.addIssue({
            code: "custom",
            message: `Record "${record}" is given more than once`,
            path: [index, "record"],
          });
        }
      });
    })
    .describe(
      'Records to update (min 1, max 100), each { record, revision } with the record ID. e.g. records: [ { record: "1", revision: "-1" } ], fields: [ { record: "1", fieldCode: "title", type: "SINGLE_LINE_TEXT", value: "Hello" }, { record: "1", fieldCode: "tags", type: "CHECK_BOX", value: "" } ]',
    ),
  ...updateRecordListsShape,
};

const outputSchema = {
  records: z
    .array(
      z.object({
        id: z.string().describe("Record ID"),
        revision: z.string().describe("New revision number after update"),
      }),
    )
    .describe("Array of updated record information"),
};

const toolName = "kintone-update-records";
const toolConfig = {
  title: "Update Records",
  description:
    "Update multiple records in a kintone app. List the records with their revisions in records, and give the values to change as items of fields (outside SUBTABLEs), and rows, tableCells, and deleteRows (SUBTABLE rows and cells) that point at the record ID. Every item is an object of strings with one value. Leave out fields you do not change. SUBTABLE rows you do not delete in deleteRows are kept, unless the SUBTABLE is emptied in fields. Use kintone-get-form-fields tool first to discover available field codes and their types, and kintone-get-records for the row IDs. Note: Some fields cannot be updated (LOOKUP copies, STATUS, CATEGORY, CALC, ASSIGNEE, FILE, auto-calculated fields).",
  inputSchema,
  outputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: false,
  },
  rejectUnknownKeys: true,
};

const readRowsSchema = z.object({
  type: z.literal("SUBTABLE"),
  value: z.array(z.object({ id: z.string() })),
});
const readRecordSchema = z.record(z.string(), z.unknown());
const readTextSchema = z.object({ value: z.string() });

const toCurrentRecord = (
  read: unknown,
  tables: readonly string[],
): [string, CurrentRecord] => {
  const fields = readRecordSchema.parse(read);
  return [
    readTextSchema.parse(fields.$id).value,
    {
      revision: readTextSchema.parse(fields.$revision).value,
      rowIds: new Map(
        tables.map((table) => {
          const rows = readRowsSchema.safeParse(fields[table]);
          // Get Records leaves out the fields the caller cannot view.
          if (!rows.success) {
            throw new Error(
              `"${table}" is not a SUBTABLE of the app, or it cannot be viewed`,
            );
          }
          return [table, rows.data.value.map(({ id }) => id)];
        }),
      ),
    },
  ];
};

// Rows that the call leaves out are kept, so the current rows of the changed
// SUBTABLEs are read before the update.
const readCurrentRecords = async (
  client: KintoneRestAPIClient,
  app: string,
  tablesByRecord: ReadonlyMap<string, readonly string[]>,
): Promise<ReadonlyMap<string, CurrentRecord>> => {
  if (tablesByRecord.size === 0) {
    return new Map();
  }
  const ids = [...tablesByRecord.keys()];
  const tables = [...new Set([...tablesByRecord.values()].flat())];
  const { records } = await client.record.getRecords({
    app,
    query: `$id in (${ids.map((id) => `"${id}"`).join(", ")})`,
    fields: ["$id", "$revision", ...tables],
  });
  const current = new Map(
    records.map((record) => toCurrentRecord(record, tables)),
  );
  const missing = ids.filter((id) => !current.has(id));
  if (missing.length > 0) {
    throw new Error(
      `Records ${missing.map((id) => `"${id}"`).join(", ")} are not found in the app`,
    );
  }
  return current;
};

const callback: KintoneToolCallback<typeof inputSchema> = async (
  { app, ...lists },
  { client },
) => {
  const current = await readCurrentRecords(client, app, tablesToRead(lists));
  const response = await client.record.updateRecords({
    app,
    records: toUpdateRecords(lists, current),
    upsert: false, // upsertモードは対象外
  });

  const result = {
    records: response.records,
  };

  return {
    structuredContent: result,
    content: [
      {
        type: "text",
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
};

export const updateRecords = createTool(toolName, toolConfig, callback);
