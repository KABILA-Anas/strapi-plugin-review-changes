import { describe, expect, it } from 'vitest';
import { diffRefs } from './refDiff';

const rel = (documentId: string, label = documentId) => ({
  $type: 'relation' as const,
  documentId,
  label,
});

const summary = (before: unknown, after: unknown) => {
  const { entries, orderChanged } = diffRefs(before, after);
  return {
    list: entries.map((e) => `${e.status}:${e.ref.$type === 'relation' ? e.ref.label : ''}`),
    orderChanged,
  };
};

describe('diffRefs', () => {
  it('shows added and removed relations in place', () => {
    expect(summary([rel('a'), rel('b'), rel('c')], [rel('a'), rel('c'), rel('d')])).toEqual({
      list: ['kept:a', 'removed:b', 'kept:c', 'added:d'],
      orderChanged: false,
    });
  });

  it('puts a removed first entry at the start', () => {
    expect(summary([rel('a'), rel('b')], [rel('b')]).list).toEqual(['removed:a', 'kept:b']);
  });

  it('detects a reorder without additions or removals', () => {
    expect(summary([rel('a'), rel('b')], [rel('b'), rel('a')])).toEqual({
      list: ['kept:b', 'kept:a'],
      orderChanged: true,
    });
  });

  it('handles single relations and empty sides', () => {
    expect(summary(null, rel('a')).list).toEqual(['added:a']);
    expect(summary(rel('a'), rel('b')).list).toEqual(['removed:a', 'added:b']);
  });

  it('uses the draft label for a kept relation', () => {
    expect(summary([rel('a', 'Oil')], [rel('a', 'Oil (draft)')]).list).toEqual([
      'kept:Oil (draft)',
    ]);
  });

  it('compares media by file id', () => {
    const media = (id: number, name: string) => ({ $type: 'media' as const, id, name });
    const { entries } = diffRefs([media(1, 'a.png')], [media(2, 'b.png')]);
    expect(entries.map((e) => e.status)).toEqual(['removed', 'added']);
  });
});
