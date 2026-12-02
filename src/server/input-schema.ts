import { z } from "zod";
import type { Tool } from "../tools/types/tool.js";

const listFormat = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * The schema that tools/call is validated against. The SDK drops keys that a
 * raw shape does not have, so a tool that sets `rejectUnknownKeys` gets a strict
 * object whose message names the keys the tool takes.
 *
 * @param tool - The tool to register
 * @returns The input schema to pass to `registerTool`
 */
export const inputSchemaOf = ({ config }: Tool) =>
  config.rejectUnknownKeys === true
    ? z.strictObject(config.inputSchema, {
        error: (issue) =>
          issue.code === "unrecognized_keys"
            ? `Unknown key${issue.keys.length > 1 ? "s" : ""} ${listFormat.format(issue.keys.map((key) => `"${key}"`))}. The tool takes only ${listFormat.format(Object.keys(config.inputSchema))}`
            : undefined,
      })
    : config.inputSchema;
