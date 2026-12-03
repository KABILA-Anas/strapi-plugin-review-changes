import { diffWordsWithSpace } from 'diff';

export type TextPart = { value: string; kind: 'same' | 'added' | 'removed' };

/** Word-level diff of two texts. A missing side counts as empty text. */
export const diffText = (before: string | null, after: string | null): TextPart[] =>
  diffWordsWithSpace(before ?? '', after ?? '')
    .filter((part) => part.value !== '')
    .map((part) => ({
      value: part.value,
      kind: part.added ? 'added' : part.removed ? 'removed' : 'same',
    }));

type BlockNode = {
  type?: string;
  text?: string;
  format?: string;
  level?: number;
  url?: string;
  image?: { name?: string; alternativeText?: string | null };
  children?: BlockNode[];
};

const inlineText = (nodes: BlockNode[] = []): string =>
  nodes
    .map((node) => (node.type === 'text' ? (node.text ?? '') : inlineText(node.children)))
    .join('');

const blockText = (node: BlockNode): string => {
  switch (node.type) {
    case 'heading':
      return `${'#'.repeat(node.level ?? 1)} ${inlineText(node.children)}`;
    case 'list':
      return (node.children ?? [])
        .map((item, index) => {
          const bullet = node.format === 'ordered' ? `${index + 1}.` : '-';
          return item.type === 'list' ? blockText(item) : `${bullet} ${inlineText(item.children)}`;
        })
        .join('\n');
    case 'quote':
      return `> ${inlineText(node.children)}`;
    case 'image':
      return `[image: ${node.image?.alternativeText || node.image?.name || ''}]`;
    default:
      return inlineText(node.children);
  }
};

/** Plain-text view of a Blocks field, one paragraph per block, so it can be word-diffed. */
export const blocksToText = (value: unknown): string | null => {
  if (!Array.isArray(value) || value.length === 0) return null;
  return (value as BlockNode[]).map(blockText).join('\n\n');
};
