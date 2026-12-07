import { z } from "zod";
import { createTool } from "../../../factory.js";
import {
  addSchema,
  moveSchema,
  removeSchema,
  rowMoveSchema,
  updateSchema,
} from "../../../../schema/app/index.js";
import { withoutAdvertisedRequired } from "../../../../schema/without-advertised-required.js";
import type { KintoneToolCallback } from "../../../types/tool.js";
import { buildRows, checkElementIds } from "./build.js";
import {
  checkNewRows,
  planAdd,
  planList,
  planMove,
  planRemove,
  planRowMove,
  planUpdate,
} from "./plan.js";
import type { Plan } from "./plan.js";

const inputSchema = {
  app: z.string().describe("The ID of the app (numeric value as string)"),
  revision: z
    .string()
    .describe(
      'Revision returned by kintone-get-form-layout with preview: true. If it does not match the current revision of the preview layout, nothing is changed. "-1" is not accepted.',
    ),
  updates: z
    .array(withoutAdvertisedRequired(updateSchema))
    .optional()
    .describe(
      'Elements whose values to change. label, elementId, width, height and innerHeight are the new values ("" for those to leave unchanged). Example: {"group":"","row":0,"column":1,"type":"LABEL","code":"","label":"<div>Title</div>","elementId":"","width":"","height":"","innerHeight":""}',
    ),
  adds: z
    .array(withoutAdvertisedRequired(addSchema))
    .optional()
    .describe(
      'LABEL, SPACER and HR elements to add. Values left "" are set by kintone. Example: {"type":"LABEL","label":"<div>Notes</div>","elementId":"","width":"","height":"","innerHeight":"","toGroup":"","toRow":2,"toColumn":0,"toNewRow":"","toType":"SINGLE_LINE_TEXT","toCode":"title"}',
    ),
  removes: z
    .array(withoutAdvertisedRequired(removeSchema))
    .optional()
    .describe("LABEL, SPACER and HR elements to remove"),
  moves: z
    .array(withoutAdvertisedRequired(moveSchema))
    .optional()
    .describe(
      'Elements to move. Elements in a SUBTABLE can only be reordered within it. The example puts the element in a new row before row 1, which is a ROW. Example: {"group":"","row":3,"column":0,"type":"NUMBER","code":"amount","toGroup":"","toRow":1,"toColumn":0,"toNewRow":"n1","toType":"ROW","toCode":""}',
    ),
  rowMoves: z
    .array(withoutAdvertisedRequired(rowMoveSchema))
    .optional()
    .describe(
      "Rows (ROW, GROUP or SUBTABLE) to move as a whole. GROUP and SUBTABLE rows can only be at the top level",
    ),
};

const outputSchema = {
  revision: z.string().describe("Updated app configuration revision number"),
};

const toolName = "kintone-patch-form-layout";
const toolConfig = {
  title: "Patch Form Layout",
  description:
    "Change part of the form layout of a kintone app (preview environment only) without sending the whole layout: " +
    "change values of elements, add and remove LABEL, SPACER and HR elements, move elements (into and out of GROUPs, and within a SUBTABLE), and move rows, GROUPs and SUBTABLEs. " +
    "Read the layout with kintone-get-form-layout with preview: true first. Every position in every item is a 0-based index in that result, even when other items of the same call add, remove or move elements: " +
    'group is the code of the GROUP containing the row or "" for the top level, row is the index of the row in that layout, and column is the index in the fields of the row or SUBTABLE. ' +
    "A destination is before what is now at that position, or the end when the index equals the length. " +
    "Fields cannot be added or removed here; use kintone-add-form-fields (which places a new field at the end of the layout) and kintone-delete-form-fields, then move them. " +
    "Field labels are changed with kintone-update-form-fields, and the whole layout is replaced with kintone-update-form-layout. " +
    "Rows left with no elements are removed. If any item is invalid, nothing is changed. " +
    "Read the layout again before the next change. Changes require kintone-deploy-app to apply to live app.",
  inputSchema,
  outputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
};

const callback: KintoneToolCallback<typeof inputSchema> = async (
  {
    app,
    revision,
    updates = [],
    adds = [],
    removes = [],
    moves = [],
    rowMoves = [],
  },
  { client },
) => {
  const items =
    updates.length +
    adds.length +
    removes.length +
    moves.length +
    rowMoves.length;
  if (items === 0) {
    throw new Error(
      "Nothing to change. Give at least one item in updates, adds, removes, moves or rowMoves.",
    );
  }
  if (revision === "-1") {
    throw new Error(
      'Revision "-1" is not accepted. ' +
        "Pass the revision returned by kintone-get-form-layout with preview: true.",
    );
  }

  const current = await client.app.getFormLayout({ app, preview: true });
  if (revision !== current.revision) {
    throw new Error(
      `Revision ${revision} does not match the current revision ${current.revision} of the preview layout. ` +
        "Read the layout again with kintone-get-form-layout with preview: true, and point at the elements in that result.",
    );
  }

  const plan: Plan = {
    errors: [],
    changes: new Map(),
    removedFields: new Map(),
    movedRows: new Map(),
    fieldInserts: new Map(),
    rowInserts: new Map(),
    newRows: new Map(),
  };
  planList(plan, "updates", updates, planUpdate(plan, current.layout));
  planList(plan, "removes", removes, planRemove(plan, current.layout));
  planList(plan, "rowMoves", rowMoves, planRowMove(plan, current.layout));
  planList(plan, "moves", moves, planMove(plan, current.layout));
  planList(plan, "adds", adds, planAdd(plan, current.layout));
  checkNewRows(plan);
  const layout = buildRows(plan, "", current.layout);
  const errors = [
    ...plan.errors,
    ...checkElementIds(layout, { updates, adds }),
  ];
  if (errors.length > 0) {
    throw new Error(
      `Nothing was changed because of the following errors:\n${errors.join("\n")}`,
    );
  }

  const response = await client.app.updateFormLayout({
    app,
    layout,
    revision: current.revision,
  });

  const result = {
    revision: response.revision,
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

export const patchFormLayout = createTool(toolName, toolConfig, callback);
