import { describe, expect, it } from 'vitest';
import type { Attributes, SchemaContext } from './attributes';
import { diffDocument } from './diff';

const components: Record<string, Attributes> = {
  'shared.seo': {
    metaTitle: { type: 'string' },
    image: { type: 'media', multiple: false },
  },
  'blocks.quote': { text: { type: 'text' }, author: { type: 'string' } },
};

const context: SchemaContext = { getComponentAttributes: (uid) => components[uid] };

const attributes: Attributes = {
  title: { type: 'string' },
  views: { type: 'integer' },
  featured: { type: 'boolean' },
  body: { type: 'blocks' },
  author: { type: 'relation', relation: 'manyToOne', target: 'api::author.author' },
  tags: { type: 'relation', relation: 'manyToMany', target: 'api::tag.tag' },
  cover: { type: 'media', multiple: false },
  seo: { type: 'component', component: 'shared.seo', repeatable: false },
  sections: { type: 'dynamiczone', components: ['blocks.quote'] },
  slug: { type: 'uid', pluginOptions: { i18n: { localized: false } } },
  secret: { type: 'password' },
};

const base = {
  id: 1,
  documentId: 'doc1',
  publishedAt: null,
  updatedAt: '2026-12-01',
  title: 'Hello',
  views: 3,
  featured: false,
  body: [{ type: 'paragraph', children: [{ type: 'text', text: 'Hi' }] }],
  author: { id: 10, documentId: 'a1', name: 'Ana' },
  tags: [
    { id: 20, documentId: 't1', name: 'Oil' },
    { id: 21, documentId: 't2', name: 'Car' },
  ],
  cover: { id: 5, name: 'cover.png', url: '/cover.png', mime: 'image/png' },
  seo: { id: 100, metaTitle: 'Hello', image: null },
  sections: [{ __component: 'blocks.quote', id: 200, text: 'Quote', author: 'Me' }],
  slug: 'hello',
  secret: 'x',
};

const diff = (draft: Record<string, unknown>, published: Record<string, unknown> = base) =>
  diffDocument(attributes, { ...base, ...draft }, published, context);

describe('diffDocument', () => {
  it('returns nothing when only system fields and component ids differ', () => {
    expect(
      diff({
        id: 2,
        publishedAt: '2026-12-02',
        updatedAt: '2026-12-03',
        seo: { ...base.seo, id: 101 },
        sections: [{ ...base.sections[0], id: 201 }],
      }),
    ).toEqual([]);
  });

  it('ignores a relation whose target label changed but points to the same document', () => {
    expect(diff({ author: { id: 11, documentId: 'a1', name: 'Ana (draft)' } })).toEqual([]);
  });

  it('treats null, empty string and empty list as the same empty value', () => {
    expect(
      diffDocument(attributes, { title: '', tags: [] }, { title: null, tags: null }, context),
    ).toEqual([]);
  });

  it('reports scalar changes with added, removed and changed kinds', () => {
    const changes = diff({ title: 'Hello world', views: null }, { ...base, featured: null });
    expect(changes).toEqual([
      { field: 'title', type: 'string', kind: 'changed', before: 'Hello', after: 'Hello world' },
      { field: 'views', type: 'integer', kind: 'removed', before: 3, after: null },
      { field: 'featured', type: 'boolean', kind: 'added', before: null, after: false },
    ]);
  });

  it('reports relation and media changes as refs', () => {
    const [tags, cover] = diff({
      tags: [{ id: 20, documentId: 't1', name: 'Oil' }],
      cover: { id: 6, name: 'new.png', url: '/new.png', mime: 'image/png' },
    });
    expect(tags.field).toBe('tags');
    expect(tags.after).toEqual([{ $type: 'relation', documentId: 't1', label: 'Oil' }]);
    expect(cover).toMatchObject({
      field: 'cover',
      before: { $type: 'media', id: 5 },
      after: { $type: 'media', id: 6, name: 'new.png' },
    });
  });

  it('gives images a thumbnail, preferring the generated thumbnail format', () => {
    const [cover] = diff({
      cover: {
        id: 7,
        name: 'big.jpg',
        url: '/uploads/big.jpg',
        mime: 'image/jpeg',
        formats: { thumbnail: { url: '/uploads/thumbnail_big.jpg' } },
      },
    });
    expect(cover.before).toMatchObject({ thumbnailUrl: '/cover.png' });
    expect(cover.after).toMatchObject({ thumbnailUrl: '/uploads/thumbnail_big.jpg' });
  });

  it('gives no thumbnail to files that are not images', () => {
    const [cover] = diff({
      cover: { id: 8, name: 'doc.pdf', url: '/doc.pdf', mime: 'application/pdf' },
    });
    expect(cover.after).not.toHaveProperty('thumbnailUrl');
  });

  it('never uses locale or dates as a relation label', () => {
    const [change] = diff({
      author: { id: 12, documentId: 'a2', locale: 'en', publishedAt: '2026-12-01' },
    });
    expect(change.after).toEqual({ $type: 'relation', documentId: 'a2' });
  });

  it('uses the label chosen by the service, or none', () => {
    const [change] = diff({
      tags: [
        { id: 20, documentId: 't1', name: 'Oil', __reviewLabel: null },
        { id: 22, documentId: 't3', name: 'New', __reviewLabel: 'New' },
      ],
    });
    expect(change.after).toEqual([
      { $type: 'relation', documentId: 't1' },
      { $type: 'relation', documentId: 't3', label: 'New' },
    ]);
  });

  it('reports a reordered relation list as a change', () => {
    expect(diff({ tags: [...base.tags].reverse() }).map((c) => c.field)).toEqual(['tags']);
  });

  it('reports changes inside components and dynamic zones', () => {
    const changes = diff({
      seo: { id: 300, metaTitle: 'Hello!', image: null },
      sections: [{ __component: 'blocks.quote', id: 301, text: 'Quote', author: 'You' }],
    });
    expect(changes.map((c) => c.field)).toEqual(['seo', 'sections']);
    expect(changes[1].after).toEqual([
      { __component: 'blocks.quote', text: 'Quote', author: 'You' },
    ]);
  });

  it('flags shared fields and never compares passwords', () => {
    const changes = diff({ slug: 'hello-2', secret: 'y' });
    expect(changes).toEqual([
      {
        field: 'slug',
        type: 'uid',
        kind: 'changed',
        before: 'hello',
        after: 'hello-2',
        shared: true,
      },
    ]);
  });

  it('skips fields removed from both versions by sanitizeOutput', () => {
    const { title: _a, ...draft } = { ...base, title: 'Other' };
    const { title: _b, ...published } = base;
    expect(diffDocument(attributes, draft, published, context)).toEqual([]);
  });
});

describe('diffDocument nested changes', () => {
  const seo = (metaTitle: string) => ({ id: 1, metaTitle, image: null });
  const quote = (id: number, text: string, author = 'Me') => ({
    __component: 'blocks.quote',
    id,
    text,
    author,
  });

  it('lists the fields that changed inside a single component', () => {
    const [change] = diff({ seo: seo('Hello SEO') });
    expect(change.fields).toEqual([
      { field: 'metaTitle', type: 'string', kind: 'changed', before: 'Hello', after: 'Hello SEO' },
    ]);
  });

  it('lists every filled field of an added component', () => {
    const [change] = diff({ seo: seo('New') }, { ...base, seo: null });
    expect(change.kind).toBe('added');
    expect(change.fields?.map((f) => `${f.field}:${f.kind}`)).toEqual(['metaTitle:added']);
  });

  it('matches dynamic zone items by content, not by id', () => {
    const published = {
      ...base,
      sections: [quote(1, 'One'), quote(2, 'Two'), quote(3, 'Three')],
    };
    const [change] = diff(
      { sections: [quote(91, 'One'), quote(93, 'Three!'), quote(94, 'Four', 'You')] },
      published,
    );
    expect(
      change.items?.map((i) => [i.kind, i.beforeIndex ?? '-', i.afterIndex ?? '-'].join(' ')),
    ).toEqual(['unchanged 0 0', 'removed 1 -', 'changed 2 1', 'added - 2']);
    const changed = change.items?.find((i) => i.kind === 'changed');
    expect(changed?.component).toBe('blocks.quote');
    expect(changed?.fields).toEqual([
      { field: 'text', type: 'text', kind: 'changed', before: 'Three', after: 'Three!' },
    ]);
    expect(change.items?.find((i) => i.kind === 'unchanged')?.fields).toBeUndefined();
  });
});
