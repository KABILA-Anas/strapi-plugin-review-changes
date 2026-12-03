/**
 * Matches the items of two lists (published → draft) without relying on ids: Strapi gives
 * published components new ids on every publish, so the only link between versions is content.
 *
 * 1. Identical items that keep their relative order are "unchanged" (longest common subsequence).
 * 2. Identical items left over are "moved".
 * 3. Remaining items of the same kind are paired by similarity and are "changed".
 * 4. What is left is "removed" or "added".
 */

export type AlignKind = 'unchanged' | 'moved' | 'changed' | 'added' | 'removed';

export interface AlignedPair {
  kind: AlignKind;
  beforeIndex?: number;
  afterIndex?: number;
}

export interface AlignOptions<T> {
  /** Identity of an item's content: equal keys mean identical items. */
  key: (item: T) => string;
  /** Items of different groups are never paired as "changed" (e.g. different components). */
  group: (item: T) => string;
  /** Between 0 and 1. Pairs scoring 0 are treated as a removal plus an addition. */
  similarity: (before: T, after: T) => number;
}

type Cell = {
  length: number;
  distance: number;
  step: 'match' | 'skipBefore' | 'skipAfter' | 'end';
};

/** Longer is better; for equal length, matched items that moved less are better. */
const better = (a: Cell, b: Cell) =>
  a.length > b.length || (a.length === b.length && a.distance < b.distance);

/**
 * Longest common subsequence. When several are equally long, it keeps the one whose items
 * stayed closest to their place, so that the item the editor actually dragged is the one
 * reported as moved (e.g. the last item dragged to the top).
 */
const longestCommonSubsequence = (before: string[], after: string[]): Array<[number, number]> => {
  const rows = before.length;
  const cols = after.length;
  const end: Cell = { length: 0, distance: 0, step: 'end' };
  const table: Cell[][] = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(end));
  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      const skipBefore: Cell = { ...table[i + 1][j], step: 'skipBefore' };
      const skipAfter: Cell = { ...table[i][j + 1], step: 'skipAfter' };
      let best = better(skipAfter, skipBefore) ? skipAfter : skipBefore;
      if (before[i] === after[j]) {
        const next = table[i + 1][j + 1];
        const match: Cell = {
          length: next.length + 1,
          distance: next.distance + Math.abs(i - j),
          step: 'match',
        };
        if (!better(best, match)) best = match;
      }
      table[i][j] = best;
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    const { step } = table[i][j];
    if (step === 'match') {
      pairs.push([i, j]);
      i += 1;
      j += 1;
    } else if (step === 'skipBefore') {
      i += 1;
    } else {
      j += 1;
    }
  }
  return pairs;
};

export const alignLists = <T>(before: T[], after: T[], options: AlignOptions<T>): AlignedPair[] => {
  const beforeKeys = before.map(options.key);
  const afterKeys = after.map(options.key);
  const pairs: AlignedPair[] = [];

  const freeBefore = new Set(before.map((_, index) => index));
  const freeAfter = new Set(after.map((_, index) => index));
  const take = (kind: AlignKind, beforeIndex: number, afterIndex: number) => {
    pairs.push({ kind, beforeIndex, afterIndex });
    freeBefore.delete(beforeIndex);
    freeAfter.delete(afterIndex);
  };

  for (const [beforeIndex, afterIndex] of longestCommonSubsequence(beforeKeys, afterKeys)) {
    take('unchanged', beforeIndex, afterIndex);
  }

  for (const afterIndex of [...freeAfter]) {
    const match = [...freeBefore].find((index) => beforeKeys[index] === afterKeys[afterIndex]);
    if (match !== undefined) take('moved', match, afterIndex);
  }

  for (const afterIndex of [...freeAfter]) {
    let best: { index: number; score: number } | null = null;
    for (const beforeIndex of freeBefore) {
      if (options.group(before[beforeIndex]) !== options.group(after[afterIndex])) continue;
      const score = options.similarity(before[beforeIndex], after[afterIndex]);
      const closer =
        best !== null &&
        score === best.score &&
        Math.abs(beforeIndex - afterIndex) < Math.abs(best.index - afterIndex);
      if (score > 0 && (best === null || score > best.score || closer)) {
        best = { index: beforeIndex, score };
      }
    }
    if (best) take('changed', best.index, afterIndex);
  }

  for (const afterIndex of freeAfter) pairs.push({ kind: 'added', afterIndex });

  // Removed items go right after the item that preceded them in the published list.
  const afterPositionOf = (beforeIndex: number) =>
    pairs.find((pair) => pair.beforeIndex === beforeIndex && pair.afterIndex !== undefined)
      ?.afterIndex;
  const removed = [...freeBefore].map((beforeIndex) => {
    let anchor = -1;
    for (let index = beforeIndex - 1; index >= 0; index -= 1) {
      const position = afterPositionOf(index);
      if (position !== undefined) {
        anchor = position;
        break;
      }
    }
    return { pair: { kind: 'removed' as const, beforeIndex }, sortKey: anchor + 0.5 };
  });

  return [...pairs.map((pair) => ({ pair, sortKey: pair.afterIndex! })), ...removed]
    .sort((a, b) => a.sortKey - b.sortKey || (a.pair.beforeIndex ?? 0) - (b.pair.beforeIndex ?? 0))
    .map(({ pair }) => pair);
};
