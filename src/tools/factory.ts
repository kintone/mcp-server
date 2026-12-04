import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { z, ZodObject, ZodRawShape } from "zod";
import type {
  ToolConfig,
  KintoneToolCallback,
  Tool,
  ToolCallbackOptions,
} from "./types/tool.js";

export const createTool = <
  InputArgs extends ZodRawShape,
  OutputArgs extends ZodRawShape,
>(
  name: string,
  config: ToolConfig<InputArgs, OutputArgs>,
  callback: KintoneToolCallback<InputArgs>,
): Tool<InputArgs, OutputArgs> => {
  return {
    name,
    config,
    callback,
  };
};

export const createToolCallback = <InputArgs extends ZodRawShape>(
  callback: KintoneToolCallback<InputArgs>,
  options: ToolCallbackOptions,
) => {
  return (args: z.infer<ZodObject<InputArgs>>) => callback(args, options);
};

/**
 * Builds a tool result that returns `structuredContent` and the same value as
 * a text block, for clients that read only `content`.
 *
 * The text is JSON without indentation. Indentation adds whitespace to every
 * response but no information for the model.
 *
 * @see https://modelcontextprotocol.io/specification/2025-11-25/server/tools#structured-content
 */
export const createToolResult = (
  structuredContent: NonNullable<CallToolResult["structuredContent"]>,
): CallToolResult => ({
  structuredContent,
  content: [{ type: "text", text: JSON.stringify(structuredContent) }],
});
