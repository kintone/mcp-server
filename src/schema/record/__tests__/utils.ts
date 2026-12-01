import { z } from "zod";
import { addRecordListsShape, updateRecordListsShape } from "../list-items.js";

export const addLists = z.object(addRecordListsShape);
export const updateLists = z.object(updateRecordListsShape);

export const field = (
  fieldCode: string,
  type: string,
  value: string,
  record = "1",
) => ({
  record,
  fieldCode,
  type,
  value,
});

export const row = (table: string, rowName: string, record = "1") => ({
  record,
  table,
  row: rowName,
});

export const cell = (
  table: string,
  rowName: string,
  fieldCode: string,
  type: string,
  value: string,
  record = "1",
) => ({ record, table, row: rowName, fieldCode, type, value });

export const issuesOf = (lists: object, schema: z.ZodType = addLists) =>
  schema.safeParse(lists).error?.issues.map(({ path, message }) => ({
    path,
    message,
  }));
