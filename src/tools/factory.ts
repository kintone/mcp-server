import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { z, ZodObject, ZodRawShape } from "zod";
import type {
  ToolConfig,
  KintoneToolCallback,
  KintoneToolResult,
  Tool,
  ToolCallback,
  ToolCallbackOptions,
} from "./types/tool.js";

/**
 * Builds the result returned to the client. When the callback omits content,
 * the value is returned as JSON text without indentation, or no text when the
 * output schema has no fields. Content from the callback is returned as is.
 *
 * @param result - Result of the tool
 * @param outputSchema - Output schema of the tool
 * @returns The result returned to the client
 * @see https://modelcontextprotocol.io/specification/2025-11-25/server/tools#structured-content
 */
const toCallToolResult = <OutputArgs extends ZodRawShape>(
  { structuredContent, content }: KintoneToolResult<OutputArgs>,
  outputSchema: OutputArgs,
): CallToolResult => {
  if (content !== undefined) {
    return { structuredContent, content };
  }
  if (Object.keys(outputSchema).length === 0) {
    return { structuredContent, content: [] };
  }
  return {
    structuredContent,
    content: [{ type: "text", text: JSON.stringify(structuredContent) }],
  };
};

export const createTool = <
  InputArgs extends ZodRawShape,
  OutputArgs extends ZodRawShape,
>(
  name: string,
  config: ToolConfig<InputArgs, OutputArgs>,
  callback: KintoneToolCallback<InputArgs, OutputArgs>,
): Tool<InputArgs, OutputArgs> => {
  return {
    name,
    config,
    callback: async (args, options) =>
      toCallToolResult(await callback(args, options), config.outputSchema),
  };
};

export const createToolCallback = <InputArgs extends ZodRawShape>(
  callback: ToolCallback<InputArgs>,
  options: ToolCallbackOptions,
) => {
  return (args: z.infer<ZodObject<InputArgs>>) => callback(args, options);
};
