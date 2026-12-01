import { toFieldValues } from "./field-values.js";
import type { RecordForParameter } from "./field-values.js";
import { keyOf } from "./list-items.js";
import type { CellItem, RowItem, ValueItem } from "./list-items.js";

interface RecordLists {
  readonly records: ReadonlyArray<{ readonly record: string }>;
  readonly fields?: readonly ValueItem[] | undefined;
  readonly rows?: readonly RowItem[] | undefined;
  readonly tableCells?: readonly CellItem[] | undefined;
}

interface Located<T> {
  readonly item: T;
  readonly at: string;
}

const locate = <T>(name: string, items: readonly T[] = []): Array<Located<T>> =>
  items.map((item, index) => ({ item, at: `${name}[${index}]` }));

const listIssues = ({
  records,
  fields = [],
  rows = [],
  tableCells,
}: RecordLists): string[] => {
  const known = new Set(records.map(({ record }) => record));
  const listedRows = new Set(
    rows.map(({ record, table, row }) => keyOf(record, table, row)),
  );
  // A SUBTABLE given in fields, whatever its type, would be overwritten by its
  // rows, so the two cannot be mixed.
  const inFields = new Set(
    fields.map(({ record, fieldCode }) => keyOf(record, fieldCode)),
  );
  const tableItems = [
    ...locate("rows", rows),
    ...locate("tableCells", tableCells),
  ];
  return [
    ...[...locate("fields", fields), ...tableItems]
      .filter(({ item }) => !known.has(item.record))
      .map(({ item, at }) => `${at}.record "${item.record}" is not in records`),
    ...locate("tableCells", tableCells)
      .filter(
        ({ item: { record, table, row } }) =>
          !listedRows.has(keyOf(record, table, row)),
      )
      .map(
        ({ item: { table, row }, at }) =>
          `${at}.row "${row}" of "${table}" is not in rows. List every new row in rows`,
      ),
    ...tableItems
      .filter(({ item: { record, table } }) =>
        inFields.has(keyOf(record, table)),
      )
      .map(
        ({ item: { table }, at }) =>
          `${at}.table "${table}" is also given in fields. Give a SUBTABLE either in fields as { type: "SUBTABLE", value: "" }, which leaves it with no rows, or in rows and tableCells`,
      ),
  ];
};

/**
 * Checks how the lists point at each other and converts them into one record
 * to add for each item of `records`, in the shape the kintone REST API takes.
 * SUBTABLE rows keep the order of `rows`.
 *
 * @param lists - `records` and the lists validated by `addRecordListsShape`
 * @returns The records keyed by field code, in the order of `records`
 * @throws Error listing every problem when an item points at a record or row
 *   that is not listed, or a SUBTABLE is given both in fields and in rows or tableCells
 */
export const toAddRecords = (lists: RecordLists): RecordForParameter[] => {
  const issues = listIssues(lists);
  if (issues.length > 0) {
    throw new Error(issues.join("\n"));
  }
  const { records, fields = [], rows = [], tableCells = [] } = lists;
  return records.map(({ record }) => {
    const rowsOfRecord = rows.filter((item) => item.record === record);
    const cells = tableCells.filter((cell) => cell.record === record);
    const tables = [...new Set(rowsOfRecord.map(({ table }) => table))];
    return {
      ...toFieldValues(fields.filter((item) => item.record === record)),
      ...Object.fromEntries(
        tables.map((table) => [
          table,
          {
            value: rowsOfRecord
              .filter((item) => item.table === table)
              .map(({ row }) => ({
                value: toFieldValues(
                  cells.filter(
                    (cell) => cell.table === table && cell.row === row,
                  ),
                ),
              })),
          },
        ]),
      ),
    };
  });
};
