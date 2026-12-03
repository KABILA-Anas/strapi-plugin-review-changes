/** Matches the `RelationRef` and `MediaRef` shapes sent by the server. */
export type Ref =
  | { $type: 'relation'; documentId: string; label?: string }
  | {
      $type: 'media';
      id: number | string;
      name?: string;
      url?: string;
      mime?: string;
      thumbnailUrl?: string;
    };

export type RefStatus = 'kept' | 'added' | 'removed';

export const isRef = (value: unknown): value is Ref =>
  Boolean(value) && typeof value === 'object' && typeof (value as Ref).$type === 'string';

export const refKey = (ref: Ref) =>
  ref.$type === 'relation' ? `relation:${ref.documentId}` : `media:${ref.id}`;

export const refLabel = (ref: Ref) =>
  ref.$type === 'relation' ? (ref.label ?? ref.documentId) : (ref.name ?? `#${ref.id}`);

const toList = (value: unknown): Ref[] =>
  value === null || value === undefined
    ? []
    : (Array.isArray(value) ? value : [value]).filter(isRef);

/**
 * Relation or media list in draft order, with removed entries kept where they were. Labels come
 * from the draft side, since that is what will be published.
 */
export const diffRefs = (before: unknown, after: unknown) => {
  const previous = toList(before);
  const next = toList(after);
  const previousKeys = previous.map(refKey);
  const nextKeys = new Set(next.map(refKey));

  const entries: Array<{ ref: Ref; status: RefStatus }> = next.map((ref) => ({
    ref,
    status: previousKeys.includes(refKey(ref)) ? 'kept' : 'added',
  }));
  previous.forEach((ref, index) => {
    if (nextKeys.has(refKey(ref))) return;
    // Insert after the entry that preceded it in the published list.
    const anchor = previousKeys
      .slice(0, index)
      .reverse()
      .find((key) => nextKeys.has(key));
    const position = anchor ? entries.findIndex((e) => refKey(e.ref) === anchor) + 1 : 0;
    entries.splice(position, 0, { ref, status: 'removed' });
  });

  const kept = (list: string[]) =>
    list.filter((key) => previousKeys.includes(key) && nextKeys.has(key));
  const orderChanged = kept(previousKeys).join('|') !== kept(next.map(refKey)).join('|');

  return { entries, orderChanged };
};
