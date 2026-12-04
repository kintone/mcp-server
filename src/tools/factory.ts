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
 * Builds a tool result that returns the value as `structuredContent` and as
 * JSON text without indentation, for clients that read only `content`.
 * Without a value, returns an empty result with no text.
 *
 * @param structuredContent - Value the tool returns, or nothing for a tool that returns nothing
 * @returns The tool result
 * @see https://modelcontextprotocol.io/specification/2025-11-25/server/tools#structured-content
 */
export const createToolResult = (
  structuredContent?: NonNullable<CallToolResult["structuredContent"]>,
): CallToolResult =>
  structuredContent === undefined
    ? { structuredContent: {}, content: [] }
    : {
        structuredContent,
        content: [{ type: "text", text: JSON.stringify(structuredContent) }],
      };
