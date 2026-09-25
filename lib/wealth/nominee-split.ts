import type { NomineeRecord } from '@/api/types/wealth';

export const NEW_NOMINEE_KEY = '__new__';

export const MAX_NOMINEES = 3;

export const DEFAULT_SPLIT: Record<number, number[]> = {
  1: [100],
  2: [50, 50],
  3: [40, 30, 30],
};

export interface NomineeSplitRow {
  key: string;
  name: string;
  allocation: string;
  isManuallySet: boolean;
}

export function parseShare(value: string): number | null {
  const shareDigits = value.trim();
  if (!/^\d{1,3}$/.test(shareDigits)) return null;
  return Number(shareDigits);
}

export function shareText(value: number | null | undefined): string {
  return value === undefined || value === null ? '' : String(Math.round(value));
}

export function evenSplit(total: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(total / count);
  const leftover = total - base * count;
  return Array.from({ length: count }, (_, index) =>
    index < leftover ? base + 1 : base,
  );
}

const getSavedShare = (record: NomineeRecord): number | null =>
  record.allocation_percentage === undefined ||
  record.allocation_percentage === null
    ? null
    : Math.round(record.allocation_percentage);

export function balanceSplit(rows: NomineeSplitRow[]): NomineeSplitRow[] {
  if (rows.length === 0) return rows;
  if (rows.length === 1) {
    return rows[0].allocation === '100'
      ? rows
      : [{ ...rows[0], allocation: '100', isManuallySet: false }];
  }

  const automaticRows = rows.filter((row) => !row.isManuallySet);
  if (automaticRows.length === 0) return rows;

  const allocatedShare = rows.reduce(
    (sum, row) =>
      row.isManuallySet ? sum + (parseShare(row.allocation) ?? 0) : sum,
    0,
  );
  const remainingShare = 100 - allocatedShare;
  if (remainingShare < automaticRows.length) {
    return rows.map((row) =>
      row.isManuallySet ? row : { ...row, allocation: '' },
    );
  }

  const automaticShares = evenSplit(remainingShare, automaticRows.length);
  let nextAutomaticIndex = 0;
  return rows.map((row) => {
    if (row.isManuallySet) return row;
    const allocation = String(automaticShares[nextAutomaticIndex++]);
    return row.allocation === allocation ? row : { ...row, allocation };
  });
}

export function buildSplit(
  records: NomineeRecord[],
  subjectKey: string,
  subjectName: string,
): NomineeSplitRow[] {
  const isAdding = subjectKey === NEW_NOMINEE_KEY;
  const rows: NomineeSplitRow[] = records.map((record) => ({
    key: record.id,
    name: record.name?.trim() || 'Nominee',
    allocation: shareText(getSavedShare(record)),
    isManuallySet: false,
  }));

  if (isAdding) {
    rows.push({
      key: NEW_NOMINEE_KEY,
      name: subjectName,
      allocation: '',
      isManuallySet: false,
    });
    const defaultShares = DEFAULT_SPLIT[rows.length];
    if (defaultShares) {
      return rows.map((row, index) => ({
        ...row,
        allocation: String(defaultShares[index]),
      }));
    }
  }

  return rows.length === 1 ? balanceSplit(rows) : rows;
}

export function renameSplitRow(
  rows: NomineeSplitRow[],
  key: string,
  name: string,
): NomineeSplitRow[] {
  return rows.map((row) => (row.key === key ? { ...row, name } : row));
}

export function setSplitShare(
  rows: NomineeSplitRow[],
  key: string,
  value: string,
): NomineeSplitRow[] {
  return balanceSplit(
    rows.map((row) =>
      row.key === key
        ? { ...row, allocation: value, isManuallySet: true }
        : row,
    ),
  );
}

export function resetSplit(rows: NomineeSplitRow[]): NomineeSplitRow[] {
  const defaultShares = DEFAULT_SPLIT[rows.length];
  if (!defaultShares) {
    return balanceSplit(rows.map((row) => ({ ...row, isManuallySet: false })));
  }
  return rows.map((row, index) => ({
    ...row,
    allocation: String(defaultShares[index]),
    isManuallySet: false,
  }));
}

export function splitTotal(rows: NomineeSplitRow[]): number {
  return rows.reduce((sum, row) => sum + (parseShare(row.allocation) ?? 0), 0);
}

export function isDefaultSplit(rows: NomineeSplitRow[]): boolean {
  const defaultShares = DEFAULT_SPLIT[rows.length];
  if (!defaultShares) return false;
  return rows.every(
    (row, index) => parseShare(row.allocation) === defaultShares[index],
  );
}

export function splitError(rows: NomineeSplitRow[]): string | undefined {
  if (rows.length === 0 || rows.length > MAX_NOMINEES)
    return 'You can have 1 to 3 nominees.';
  if (rows.some((row) => parseShare(row.allocation) === null)) {
    return 'Give every nominee a whole-number share from 1 to 100.';
  }
  if (rows.some((row) => (parseShare(row.allocation) ?? 0) < 1)) {
    return 'Leave at least 1% for each of your other nominees.';
  }
  const total = splitTotal(rows);
  if (total !== 100) {
    const isOverAllocated = total > 100;
    return `The shares add up to ${total}%. ${isOverAllocated ? 'Take' : 'Add'} ${Math.abs(100 - total)}% ${isOverAllocated ? 'off' : 'to'} one of them, or tap Reset split.`;
  }
  return undefined;
}

export function shareOfRow(rows: NomineeSplitRow[], key: string): number {
  const share = parseShare(
    rows.find((row) => row.key === key)?.allocation ?? '',
  );
  if (share === null || share < 1 || share > 100)
    throw new Error('Invalid nominee share');
  return share;
}

export function shareWarning(records: NomineeRecord[]): string | undefined {
  if (records.length < 2) return undefined;
  if (records.some((record) => getSavedShare(record) === null)) {
    return 'Some nominees have no share recorded. Edit one to set the split.';
  }
  const total = records.reduce(
    (sum, record) => sum + (getSavedShare(record) ?? 0),
    0,
  );
  if (total === 100) return undefined;
  return `These shares add up to ${total}%, not 100%. Edit a nominee to fix it.`;
}
