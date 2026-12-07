import { z } from "zod";
import { createTool } from "../../factory.js";
import {
  addRecordListsShape,
  itemSchema,
  toAddRecords,
} from "../../../schema/record/index.js";
import type { KintoneToolCallback } from "../../types/tool.js";

const addRecordSchema = itemSchema(
  "records",
  {
    record: z
      .string({
        error: (issue) =>
          issue.input === undefined
            ? 'Required. Pass a name for the record, such as "1"'
            : undefined,
      })
      .describe(
        'A name for the record, such as "1". The other lists point at the record by this name',
      ),
  },
  "Give the values in fields, rows, and tableCells",
).superRefine(({ record }, ctx) => {
  if (record === "") {
    ctx.addIssue({
      code: "custom",
      message: 'record must not be ""',
      path: ["record"],
    });
  }
});

const inputSchema = {
  app: z
    .string()
    .describe("The ID of the app to add records to (numeric value as string)"),
  records: z
    .array(addRecordSchema)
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
      'Records to add (min 1, max 100), each { record } with a name such as "1". A record with no values in the other lists gets the default values. e.g. records: [ { record: "1" } ], fields: [ { record: "1", fieldCode: "title", type: "SINGLE_LINE_TEXT", value: "Hello" }, { record: "1", fieldCode: "tags", type: "CHECK_BOX", value: "a" }, { record: "1", fieldCode: "tags", type: "CHECK_BOX", value: "b" } ]',
    ),
  ...addRecordListsShape,
};

const outputSchema = {
  ids: z.array(z.string()).describe("Array of IDs of the created records"),
  revisions: z
    .array(z.string())
    .describe("Array of revision numbers of the created records"),
};

const toolName = "kintone-add-records";
const toolConfig = {
  title: "Add Records",
  description:
    "Add multiple records to a kintone app. Name each record in records, and give its values as items of fields (outside SUBTABLEs), rows, and tableCells (SUBTABLE rows and cells) that point at the record by name. Every item is an object of strings with one value. Leave out fields you do not set. Use kintone-get-form-fields tool first to discover available field codes and their types. Note: Some fields cannot be registered (LOOKUP copies, STATUS, CATEGORY, CALC, ASSIGNEE, auto-calculated fields, FILE).",
  inputSchema,
  outputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  rejectUnknownKeys: true,
};

const callback: KintoneToolCallback<typeof inputSchema> = async (
  { app, ...lists },
  { client },
) => {
  const response = await client.record.addRecords({
    app,
    records: toAddRecords(lists),
  });

  const result = {
    ids: response.ids,
    revisions: response.revisions,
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

export const addRecords = createTool(toolName, toolConfig, callback);
