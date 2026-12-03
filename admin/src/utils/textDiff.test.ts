import { describe, expect, it } from 'vitest';
import { blocksToText, diffText } from './textDiff';

const render = (parts: ReturnType<typeof diffText>) =>
  parts
    .map(({ kind, value }) =>
      kind === 'added' ? `[+${value}]` : kind === 'removed' ? `[-${value}]` : value,
    )
    .join('');

describe('diffText', () => {
  it('marks only the words that changed', () => {
    expect(render(diffText('The quick fox', 'The slow fox'))).toBe('The [-quick][+slow] fox');
  });

  it('treats a missing side as empty text', () => {
    expect(render(diffText(null, 'New'))).toBe('[+New]');
    expect(render(diffText('Old', null))).toBe('[-Old]');
  });
});

describe('blocksToText', () => {
  it('turns blocks into plain text, one paragraph per block', () => {
    expect(
      blocksToText([
        { type: 'heading', level: 2, children: [{ type: 'text', text: 'Title' }] },
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'See ' },
            { type: 'link', url: 'https://x.test', children: [{ type: 'text', text: 'this' }] },
          ],
        },
        {
          type: 'list',
          format: 'ordered',
          children: [
            { type: 'list-item', children: [{ type: 'text', text: 'one' }] },
            { type: 'list-item', children: [{ type: 'text', text: 'two' }] },
          ],
        },
        { type: 'image', image: { name: 'a.png', alternativeText: 'A car' }, children: [] },
      ]),
    ).toBe('## Title\n\nSee this\n\n1. one\n2. two\n\n[image: A car]');
  });

  it('returns null for empty values', () => {
    expect(blocksToText(null)).toBeNull();
    expect(blocksToText([])).toBeNull();
  });
});
