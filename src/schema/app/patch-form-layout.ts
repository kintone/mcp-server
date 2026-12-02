import { z } from "zod";

const missingKey = (hint: string) => (issue: { input: unknown }) =>
  issue.input === undefined
    ? `Every key of an item is required. ${hint}`
    : undefined;

const itemString = () =>
  z.string({ error: missingKey('Give "" for a key that is not used.') });

const itemIndex = () =>
  z
    .number({ error: missingKey("Give the 0-based index.") })
    .int()
    .min(0);

const position = {
  group: itemString().describe(
    'Field code of the GROUP that contains the row, or "" for a row at the top level of the layout',
  ),
  row: itemIndex().describe(
    "0-based index of the row in the top-level layout, or in the layout of the GROUP given by group",
  ),
};

const elementPosition = {
  ...position,
  column: itemIndex().describe(
    "0-based index of the element in the fields of the row (or of the SUBTABLE)",
  ),
  type: itemString().describe(
    "Type of the element at that position, as returned by kintone-get-form-layout (e.g. LABEL, SPACER, SINGLE_LINE_TEXT). The call fails if it does not match",
  ),
};

const expectedCode = itemString().describe(
  'Field code of the element at that position, as returned by kintone-get-form-layout ("" for LABEL, SPACER and HR elements, which have none). The call fails if it does not match',
);

const values = {
  label: itemString().describe(
    "Text of a LABEL element, in HTML like the label returned by kintone-get-form-layout. Only LABEL elements have it",
  ),
  elementId: itemString().describe(
    "Element ID of a LABEL, SPACER or HR element. Element IDs must be unique in the form",
  ),
  width: itemString().describe(
    "Width in pixels (numeric value as string). Every element except REFERENCE_TABLE has it",
  ),
  height: itemString().describe(
    "Height in pixels (numeric value as string). Only SPACER elements have it",
  ),
  innerHeight: itemString().describe(
    "Inner height in pixels (numeric value as string). Only MULTI_LINE_TEXT and RICH_TEXT elements have it",
  ),
};

const rowDestination = {
  toGroup: itemString().describe(
    'Field code of the GROUP to put it in, or "" for the top level of the layout',
  ),
  toRow: itemIndex().describe(
    "0-based index of the row in the top-level layout, or in the layout of the GROUP given by toGroup. Equal to the number of rows for the end",
  ),
  toType: itemString().describe(
    'Type of what is now at the destination, which ends up after the moved or added item, as returned by kintone-get-form-layout; "" at the end. The call fails if it does not match',
  ),
  toCode: itemString().describe(
    'Field code of what is now at the destination; "" for LABEL, SPACER, HR and ROW, and at the end. The call fails if it does not match',
  ),
};

const elementDestination = {
  ...rowDestination,
  toType: itemString().describe(
    'When toNewRow is "": type of the element now at toColumn of the row toRow, which ends up after the moved or added item, as returned by kintone-get-form-layout. When toNewRow is used: type of the row toRow (ROW, GROUP or SUBTABLE). "" at the end. The call fails if it does not match',
  ),
  toCode: itemString().describe(
    'When toNewRow is "": field code of the element now at toColumn of the row toRow ("" for LABEL, SPACER and HR). When toNewRow is used: field code of the row toRow ("" for a ROW). "" at the end. The call fails if it does not match',
  ),
  toColumn: itemIndex().describe(
    'When toNewRow is "": 0-based index in the fields of the row toRow, equal to the number of fields for the end. Otherwise: 0-based order in the new row',
  ),
  toNewRow: itemString().describe(
    'Name of a new row to create before the row toRow (e.g. "n1"), or "" to put it in the existing row toRow. Items with the same name go into one new row',
  ),
};

export const updateSchema = z.object({
  ...elementPosition,
  code: expectedCode,
  ...values,
});
export const addSchema = z.object({
  type: itemString().describe(
    "Type of the element to add: LABEL, SPACER or HR",
  ),
  ...values,
  ...elementDestination,
});
export const removeSchema = z.object(elementPosition);
export const moveSchema = z.object({
  ...elementPosition,
  code: expectedCode,
  ...elementDestination,
});
export const rowMoveSchema = z.object({
  ...position,
  type: itemString().describe(
    "Type of the row at that position: ROW, GROUP or SUBTABLE. The call fails if it does not match",
  ),
  code: itemString().describe(
    'Field code of the GROUP or SUBTABLE at that position, or "" for a ROW. The call fails if it does not match',
  ),
  ...rowDestination,
});

export type Update = z.infer<typeof updateSchema>;
export type Add = z.infer<typeof addSchema>;
export type Remove = z.infer<typeof removeSchema>;
export type Move = z.infer<typeof moveSchema>;
export type RowMove = z.infer<typeof rowMoveSchema>;
export type Values = Pick<Update, keyof typeof values>;
