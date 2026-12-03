import { describe, expect, it } from 'vitest';
import { alignLists, type AlignOptions } from './align';

type Item = { type: string; text: string; author?: string };

const options: AlignOptions<Item> = {
  key: (item) => JSON.stringify(item),
  group: (item) => item.type,
  similarity: (a, b) => {
    const fields = ['text', 'author'] as const;
    return fields.filter((f) => a[f] === b[f]).length / fields.length;
  },
};

const quote = (text: string, author = 'me'): Item => ({ type: 'quote', text, author });
const image = (text: string): Item => ({ type: 'image', text });
const align = (before: Item[], after: Item[]) =>
  alignLists(before, after, options).map((p) =>
    [p.kind, p.beforeIndex ?? '-', p.afterIndex ?? '-'].join(' '),
  );

describe('alignLists', () => {
  it('marks identical lists as unchanged', () => {
    expect(align([quote('a'), quote('b')], [quote('a'), quote('b')])).toEqual([
      'unchanged 0 0',
      'unchanged 1 1',
    ]);
  });

  it('pairs an edited item with its published version instead of add + remove', () => {
    expect(
      align([quote('a'), quote('b'), quote('c')], [quote('a'), quote('B'), quote('c')]),
    ).toEqual(['unchanged 0 0', 'changed 1 1', 'unchanged 2 2']);
  });

  it('places a removed item where it was', () => {
    expect(align([quote('a'), quote('b'), quote('c')], [quote('a'), quote('c', 'x')])).toEqual([
      'unchanged 0 0',
      'removed 1 -',
      'changed 2 1',
    ]);
  });

  it('removes the first item and edits the second without pairing them by position', () => {
    expect(align([quote('a', 'ann'), quote('b', 'bob')], [quote('b!', 'bob')])).toEqual([
      'removed 0 -',
      'changed 1 0',
    ]);
  });

  it('reports an added item at its new position', () => {
    expect(align([quote('a'), quote('c')], [quote('a'), quote('b', 'x'), quote('c')])).toEqual([
      'unchanged 0 0',
      'added - 1',
      'unchanged 1 2',
    ]);
  });

  it('reports a moved item', () => {
    expect(
      align([quote('a'), quote('b'), quote('c')], [quote('c'), quote('a'), quote('b')]),
    ).toEqual(['moved 2 0', 'unchanged 0 1', 'unchanged 1 2']);
  });

  it('reports the item dragged to the top as moved, not the ones it passed', () => {
    expect(
      align([quote('a'), quote('b'), quote('c')], [quote('c'), quote('a', 'x'), quote('b')]),
    ).toEqual(['moved 2 0', 'changed 0 1', 'unchanged 1 2']);
  });

  it('reports the item dragged to the bottom as moved', () => {
    expect(
      align([quote('a'), quote('b'), quote('c')], [quote('b'), quote('c'), quote('a')]),
    ).toEqual(['unchanged 1 0', 'unchanged 2 1', 'moved 0 2']);
  });

  it('never pairs items of different components', () => {
    expect(align([image('a')], [quote('a')])).toEqual(['removed 0 -', 'added - 0']);
  });

  it('treats completely different items as a removal plus an addition', () => {
    expect(align([quote('a', 'ann')], [quote('z', 'zoe')])).toEqual(['removed 0 -', 'added - 0']);
  });

  it('handles empty lists', () => {
    expect(align([], [quote('a')])).toEqual(['added - 0']);
    expect(align([quote('a')], [])).toEqual(['removed 0 -']);
  });
});
