import { toFieldValues } from "./field-values.js";
import type { RecordForParameter } from "./field-values.js";
import { isRowId, keyOf } from "./list-items.js";
import type { CellItem, RecordTool, RowItem, ValueItem } from "./list-items.js";

interface RecordLists<
  R extends { readonly record: string } = { readonly record: string },
> {
  readonly records: readonly R[];
  readonly fields?: readonly ValueItem[] | undefined;
  readonly rows?: readonly RowItem[] | undefined;
  readonly tableCells?: readonly CellItem[] | undefined;
  readonly deleteRows?: readonly RowItem[] | undefined;
}

interface Located<T> {
  readonly item: T;
  readonly at: string;
}

const locate = <T>(name: string, items: readonly T[] = []): Array<Located<T>> =>
  items.map((item, index) => ({ item, at: `${name}[${index}]` }));

const tableListsOf = {
  add: "rows and tableCells",
  update: "rows, tableCells, and deleteRows",
} as const satisfies Record<RecordTool, string>;

const listIssues = (
  tool: RecordTool,
  { records, fields = [], rows = [], tableCells, deleteRows }: RecordLists,
): string[] => {
  const known = new Set(records.map(({ record }) => record));
  const listedRows = new Set(
    rows.map(({ record, table, row }) => keyOf(record, table, row)),
  );
  const deleted = new Set(
    (deleteRows ?? []).map(({ record, table, row }) =>
      keyOf(record, table, row),
    ),
  );
  // A SUBTABLE given in fields, whatever its type, would be overwritten by its
  // rows, so the two cannot be mixed.
  const inFields = new Set(
    fields.map(({ record, fieldCode }) => keyOf(record, fieldCode)),
  );
  const tableItems = [
    ...locate("rows", rows),
    ...locate("tableCells", tableCells),
    ...locate("deleteRows", deleteRows),
  ];
  return [
    ...[...locate("fields", fields), ...tableItems]
      .filter(({ item }) => !known.has(item.record))
      .map(({ item, at }) => `${at}.record "${item.record}" is not in records`),
    ...locate("tableCells", tableCells)
      .filter(
        ({ item: { record, table, row } }) =>
          // In an update, a number points at an existing row.
          !(tool === "update" && isRowId(row)) &&
          !listedRows.has(keyOf(record, table, row)),
      )
      .map(
        ({ item: { table, row }, at }) =>
          `${at}.row "${row}" of "${table}" is not in rows. List every new row in rows`,
      ),
    ...locate("tableCells", tableCells)
      .filter(({ item: { record, table, row } }) =>
        deleted.has(keyOf(record, table, row)),
      )
      .map(
        ({ item: { table, row }, at }) =>
          `${at}.row "${row}" of "${table}" is also in deleteRows`,
      ),
    ...tableItems
      .filter(({ item: { record, table } }) =>
        inFields.has(keyOf(record, table)),
      )
      .map(
        ({ item: { table }, at }) =>
          `${at}.table "${table}" is also given in fields. Give a SUBTABLE either in fields as { type: "SUBTABLE", value: "" }, which leaves it with no rows, or in ${tableListsOf[tool]}`,
      ),
  ];
};

const failOn = (issues: readonly string[]) => {
  if (issues.length > 0) {
    throw new Error(issues.join("\n"));
  }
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
  failOn(listIssues("add", lists));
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

const tablesOf = (record: string, items: readonly RowItem[]) => [
  ...new Set(
    items.filter((item) => item.record === record).map(({ table }) => table),
  ),
];

const toRow = (row: string, cells: readonly CellItem[]) => ({
  ...(isRowId(row) ? { id: row } : {}),
  value: toFieldValues(cells.filter((cell) => cell.row === row)),
});

/**
 * Checks how the lists point at each other and returns the SUBTABLEs whose
 * current rows an update needs, for each record ID.
 *
 * @param lists - `records` and the lists validated by `updateRecordListsShape`
 * @returns The field codes of the SUBTABLEs, keyed by record ID. Records that
 *   change no SUBTABLE rows are left out
 * @throws Error listing every problem when an item points at a record or row
 *   that is not listed, a row is both changed and deleted, a SUBTABLE is given
 *   both in fields and in rows, tableCells, or deleteRows, or a record has
 *   nothing to update
 */
export const tablesToRead = (
  lists: RecordLists,
): ReadonlyMap<string, readonly string[]> => {
  const {
    records,
    fields = [],
    rows = [],
    tableCells = [],
    deleteRows = [],
  } = lists;
  const tableItems = [...rows, ...tableCells, ...deleteRows];
  const used = new Set([...fields, ...tableItems].map(({ record }) => record));
  failOn([
    ...listIssues("update", lists),
    ...records
      .filter(({ record }) => !used.has(record))
      .map(
        ({ record }) =>
          `Record "${record}" has nothing to update. Give its values in fields, rows, tableCells, or deleteRows`,
      ),
  ]);
  return new Map(
    records
      .map(({ record }): [string, string[]] => [
        record,
        tablesOf(record, tableItems),
      ])
      .filter(([, tables]) => tables.length > 0),
  );
};

/** The revision and SUBTABLE row IDs of a record before an update. */
export interface CurrentRecord {
  readonly revision: string;
  readonly rowIds: ReadonlyMap<string, readonly string[]>;
}

/**
 * Converts the lists into the records to update. The SUBTABLEs that the
 * lists change keep their current rows, except the rows in `deleteRows`, and
 * get the rows in `rows` after them. A record whose SUBTABLE rows change is
 * written at the revision its rows were read at, so that a change made after
 * the read fails instead of losing rows.
 *
 * @param lists - The lists that passed `tablesToRead`
 * @param current - The current state of the records that `tablesToRead`
 *   returned, keyed by record ID
 * @returns The records to pass to the kintone REST API, in the order of
 *   `records`
 * @throws Error listing every row ID that the record does not have, and every
 *   revision that does not match the record read
 */
export const toUpdateRecords = (
  lists: RecordLists<{ readonly record: string; readonly revision: string }>,
  current: ReadonlyMap<string, CurrentRecord>,
): Array<{ id: string; revision: string; record: RecordForParameter }> => {
  const {
    records,
    fields = [],
    rows = [],
    tableCells = [],
    deleteRows = [],
  } = lists;
  const rowIdsOf = (record: string, table: string) =>
    current.get(record)?.rowIds.get(table) ?? [];
  failOn([
    ...locate("records", records)
      .filter(({ item: { record, revision } }) => {
        const read = current.get(record);
        // A revision is "-1" or digits, so "007" is the same revision as "7".
        return (
          read !== undefined &&
          revision !== "-1" &&
          BigInt(revision) !== BigInt(read.revision)
        );
      })
      .map(
        ({ item: { record, revision }, at }) =>
          `${at}.revision "${revision}" does not match the current revision "${current.get(record)?.revision}" of record "${record}". Read the record again with kintone-get-records`,
      ),
    ...[
      ...locate("tableCells", tableCells),
      ...locate("deleteRows", deleteRows),
    ]
      .filter(
        ({ item: { record, table, row } }) =>
          isRowId(row) && !rowIdsOf(record, table).includes(row),
      )
      .map(
        ({ item: { record, table, row }, at }) =>
          `${at}.row "${row}" is not a row of "${table}" in record "${record}". Read the record again with kintone-get-records`,
      ),
  ]);
  return records.map(({ record, revision }) => {
    const cells = tableCells.filter((cell) => cell.record === record);
    const deleted = new Set(
      deleteRows
        .filter((item) => item.record === record)
        .map(({ table, row }) => keyOf(table, row)),
    );
    const tables = tablesOf(record, [...rows, ...tableCells, ...deleteRows]);
    return {
      id: record,
      revision: current.get(record)?.revision ?? revision,
      record: {
        ...toFieldValues(fields.filter((item) => item.record === record)),
        ...Object.fromEntries(
          tables.map((table) => {
            const cellsOfTable = cells.filter((cell) => cell.table === table);
            return [
              table,
              {
                value: [
                  ...rowIdsOf(record, table).filter(
                    (row) => !deleted.has(keyOf(table, row)),
                  ),
                  ...rows
                    .filter(
                      (item) => item.record === record && item.table === table,
                    )
                    .map(({ row }) => row),
                ].map((row) => toRow(row, cellsOfTable)),
              },
            ];
          }),
        ),
      },
    };
  });
};
