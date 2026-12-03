import type { FieldChange, ItemChange } from '../types';
import { alignLists } from './align';
import {
  isComparable,
  isSharedField,
  type Attribute,
  type Attributes,
  type SchemaContext,
} from './attributes';

/** A relation target, compared by documentId only (its label can differ between versions). */
export interface RelationRef {
  $type: 'relation';
  documentId: string;
  label?: string;
}

/** A media file, compared by id. */
export interface MediaRef {
  $type: 'media';
  id: number | string;
  name?: string;
  url?: string;
  mime?: string;
  /** Smallest preview Strapi generated for an image; the original for small images. */
  thumbnailUrl?: string;
}

type AnyRecord = Record<string, any>;

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  value === '' ||
  (Array.isArray(value) && value.length === 0);

/** Key the service sets on related entries: the label the user may see, or null for none. */
export const LABEL_KEY = '__reviewLabel';

/** Fields Strapi may add to a related entry that are never its label. */
const RELATION_META = new Set([
  'id',
  'documentId',
  'locale',
  'publishedAt',
  'createdAt',
  'updatedAt',
]);

const toRelationRef = (value: AnyRecord): RelationRef | AnyRecord => {
  if (typeof value?.documentId !== 'string') return value;
  const { documentId } = value;
  const label =
    LABEL_KEY in value
      ? value[LABEL_KEY]
      : Object.entries(value).find(
          ([key, v]) => !RELATION_META.has(key) && (typeof v === 'string' || typeof v === 'number'),
        )?.[1];
  return {
    $type: 'relation',
    documentId,
    ...(label !== undefined && label !== null ? { label: String(label) } : {}),
  };
};

const toMediaRef = ({ id, name, url, mime, formats }: AnyRecord): MediaRef => {
  const isImage = typeof mime === 'string' && mime.startsWith('image/');
  const thumbnailUrl = formats?.thumbnail?.url ?? (isImage ? url : undefined);
  return {
    $type: 'media',
    id,
    name,
    url,
    mime,
    ...(typeof thumbnailUrl === 'string' ? { thumbnailUrl } : {}),
  };
};

const normalizeComponent = (
  componentUid: string,
  value: AnyRecord,
  context: SchemaContext,
): AnyRecord => {
  const attributes = context.getComponentAttributes(componentUid);
  if (!attributes) {
    const { id: _id, ...rest } = value;
    return rest;
  }
  return normalizeAttributes(attributes, value, context);
};

/**
 * Turns a raw Document Service value into what the diff compares and the admin displays:
 * empty values become null, ids of components are dropped, relations and media become refs.
 */
export const normalizeValue = (
  attribute: Attribute,
  value: unknown,
  context: SchemaContext,
): unknown => {
  if (isEmpty(value)) return null;

  switch (attribute.type) {
    case 'relation':
      return Array.isArray(value)
        ? value.map((item) => toRelationRef(item))
        : toRelationRef(value as AnyRecord);

    case 'media':
      return Array.isArray(value) ? value.map(toMediaRef) : toMediaRef(value as AnyRecord);

    case 'component':
      return Array.isArray(value)
        ? value.map((item) => normalizeComponent(attribute.component, item, context))
        : normalizeComponent(attribute.component, value as AnyRecord, context);

    case 'dynamiczone':
      return (value as AnyRecord[]).map((item) => ({
        __component: item.__component,
        ...normalizeComponent(item.__component, item, context),
      }));

    default:
      return value;
  }
};

const normalizeAttributes = (
  attributes: Attributes,
  data: AnyRecord,
  context: SchemaContext,
): AnyRecord => {
  const normalized: AnyRecord = {};
  for (const [name, attribute] of Object.entries(attributes)) {
    if (!isComparable(name, attribute) || !(name in data)) continue;
    normalized[name] = normalizeValue(attribute, data[name], context);
  }
  return normalized;
};

/** Stable JSON where relations and media are reduced to their identity. */
export const comparisonKey = (value: unknown): string =>
  JSON.stringify(value, (_key, current) => {
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      if (current.$type === 'relation') return `relation:${current.documentId}`;
      if (current.$type === 'media') return `media:${current.id}`;
      return Object.fromEntries(
        Object.keys(current)
          .sort()
          .map((key) => [key, current[key]]),
      );
    }
    return current;
  });

const EMPTY: AnyRecord = {};

/** Share of the fields two component items have in common, ignoring empty ones on both sides. */
const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

/** Word overlap of two texts (Dice coefficient), so an edited sentence still looks like itself. */
const textSimilarity = (a: string, b: string) => {
  const left = words(a);
  const right = words(b);
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared += 1;
  return (2 * shared) / (left.size + right.size);
};

const similarity = (attributes: Attributes | undefined, before: AnyRecord, after: AnyRecord) => {
  const names = attributes
    ? Object.keys(attributes)
    : Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  let filled = 0;
  let score = 0;
  for (const name of names) {
    if (name === '__component') continue;
    const a = before[name] ?? null;
    const b = after[name] ?? null;
    if (a === null && b === null) continue;
    filled += 1;
    if (comparisonKey(a) === comparisonKey(b)) score += 1;
    else if (typeof a === 'string' && typeof b === 'string') score += textSimilarity(a, b);
  }
  return filled === 0 ? 1 : score / filled;
};

const diffItems = (
  attribute: Attribute,
  before: AnyRecord[],
  after: AnyRecord[],
  context: SchemaContext,
): ItemChange[] => {
  const isDynamicZone = attribute.type === 'dynamiczone';
  const componentOf = (item: AnyRecord): string =>
    isDynamicZone ? item.__component : attribute.component;
  const attributesOf = (item: AnyRecord) => context.getComponentAttributes(componentOf(item));

  return alignLists(before, after, {
    key: comparisonKey,
    group: componentOf,
    similarity: (a, b) => similarity(attributesOf(b), a, b),
  }).map(({ kind, beforeIndex, afterIndex }) => {
    const previous = beforeIndex === undefined ? EMPTY : before[beforeIndex];
    const next = afterIndex === undefined ? EMPTY : after[afterIndex];
    const item = afterIndex === undefined ? previous : next;
    const attributes = attributesOf(item);
    const needsFields = kind === 'changed' || kind === 'added' || kind === 'removed';
    return {
      kind,
      component: componentOf(item),
      ...(beforeIndex !== undefined ? { beforeIndex } : {}),
      ...(afterIndex !== undefined ? { afterIndex } : {}),
      ...(needsFields && attributes
        ? { fields: diffValues(attributes, previous, next, context) }
        : {}),
    };
  });
};

/** Compares two normalized objects (see `normalizeValue`) attribute by attribute. */
const diffValues = (
  attributes: Attributes,
  before: AnyRecord,
  after: AnyRecord,
  context: SchemaContext,
): FieldChange[] => {
  const changes: FieldChange[] = [];

  for (const [field, attribute] of Object.entries(attributes)) {
    if (!isComparable(field, attribute)) continue;
    // A field the user may not read is removed by sanitizeOutput from both versions.
    if (!(field in before) && !(field in after)) continue;

    const previous = before[field] ?? null;
    const next = after[field] ?? null;
    if (comparisonKey(previous) === comparisonKey(next)) continue;

    const change: FieldChange = {
      field,
      type: attribute.type,
      kind: previous === null ? 'added' : next === null ? 'removed' : 'changed',
      before: previous,
      after: next,
      ...(isSharedField(attribute) ? { shared: true } : {}),
    };

    const isList =
      attribute.type === 'dynamiczone' || (attribute.type === 'component' && attribute.repeatable);
    if (isList) {
      change.items = diffItems(attribute, previous ?? [], next ?? [], context);
    } else if (attribute.type === 'component') {
      const componentAttributes = context.getComponentAttributes(attribute.component);
      change.component = attribute.component;
      if (componentAttributes) {
        change.fields = diffValues(componentAttributes, previous ?? EMPTY, next ?? EMPTY, context);
      }
    }

    changes.push(change);
  }

  return changes;
};

/**
 * Compares the draft and the published version of one locale of a document, field by field.
 * Both inputs are expected to be sanitized and populated with `buildPopulate`.
 */
export const diffDocument = (
  attributes: Attributes,
  draft: AnyRecord,
  published: AnyRecord,
  context: SchemaContext,
): FieldChange[] =>
  diffValues(
    attributes,
    normalizeAttributes(attributes, published, context),
    normalizeAttributes(attributes, draft, context),
    context,
  );
