import type { KintoneRestAPIClient } from "@kintone/rest-api-client";
import type {
  CallToolResult,
  ToolAnnotations,
} from "@modelcontextprotocol/sdk/types.js";
import type { ZodObject, ZodRawShape, z } from "zod";

export type ToolCallbackOptions = {
  client: KintoneRestAPIClient;
  attachmentsDir?: string;
};

/**
 * Behavior hints every tool advertises to clients, all set explicitly so
 * that none falls back to the pessimistic default of the MCP specification.
 * docs/dev/tool-annotations.md describes how to decide each value.
 *
 * @see https://modelcontextprotocol.io/specification/2025-11-25/schema#toolannotations
 */
export type ToolAnnotationHints = Required<
  Pick<
    ToolAnnotations,
    "readOnlyHint" | "destructiveHint" | "idempotentHint" | "openWorldHint"
  >
>;

export type ToolConfig<
  InputArgs extends ZodRawShape,
  OutputArgs extends ZodRawShape,
> = {
  title: string;
  description: string;
  inputSchema: InputArgs;
  outputSchema: OutputArgs;
  annotations: ToolAnnotationHints;
  /** Rejects keys that inputSchema does not have, instead of dropping them. */
  rejectUnknownKeys?: boolean;
};

export type Tool<
  InputArgs extends ZodRawShape = ZodRawShape,
  OutputArgs extends ZodRawShape = ZodRawShape,
> = {
  name: string;
  config: ToolConfig<InputArgs, OutputArgs>;
  callback: ToolCallback<InputArgs>;
};

/**
 * Callback that `createTool` registers with the MCP server.
 */
export type ToolCallback<InputArgs extends ZodRawShape> = (
  args: z.infer<ZodObject<InputArgs>>,
  extra: ToolCallbackOptions,
) => Promise<CallToolResult>;

/**
 * Result of a tool: the value of the output schema, and optionally the
 * content blocks to return instead of the value as JSON text.
 */
export type KintoneToolResult<OutputArgs extends ZodRawShape> = {
  structuredContent: z.infer<ZodObject<OutputArgs>>;
  content?: CallToolResult["content"];
};

export type KintoneToolCallback<
  InputArgs extends ZodRawShape,
  OutputArgs extends ZodRawShape,
> = (
  args: z.infer<ZodObject<InputArgs>>,
  extra: ToolCallbackOptions,
) => KintoneToolResult<OutputArgs> | Promise<KintoneToolResult<OutputArgs>>;
