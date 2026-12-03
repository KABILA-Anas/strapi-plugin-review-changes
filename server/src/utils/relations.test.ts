import { describe, expect, it } from 'vitest';
import type { Attributes, SchemaContext } from './attributes';
import { forEachRelation } from './relations';

const components: Record<string, Attributes> = {
  'shared.seo': { tag: { type: 'relation', relation: 'oneToOne', target: 'api::tag.tag' } },
  'blocks.related': {
    products: { type: 'relation', relation: 'oneToMany', target: 'api::product.product' },
  },
};
const context: SchemaContext = { getComponentAttributes: (uid) => components[uid] };

const attributes: Attributes = {
  title: { type: 'string' },
  categories: { type: 'relation', relation: 'manyToMany', target: 'api::category.category' },
  owner: { type: 'relation', relation: 'morphToOne' },
  seo: { type: 'component', component: 'shared.seo' },
  blocks: { type: 'dynamiczone', components: ['blocks.related'] },
};

describe('forEachRelation', () => {
  it('visits relations at the top level, in components and in dynamic zones', () => {
    const seen: string[] = [];
    forEachRelation(
      attributes,
      {
        title: 'x',
        categories: [{ documentId: 'c1' }, { documentId: 'c2' }],
        owner: { documentId: 'skip-morph' },
        seo: { tag: { documentId: 't1' } },
        blocks: [{ __component: 'blocks.related', products: [{ documentId: 'p1' }] }],
      },
      context,
      (target, entry) => seen.push(`${target}:${entry.documentId}`),
    );
    expect(seen).toEqual([
      'api::category.category:c1',
      'api::category.category:c2',
      'api::tag.tag:t1',
      'api::product.product:p1',
    ]);
  });

  it('ignores missing values', () => {
    const seen: string[] = [];
    forEachRelation(attributes, { categories: null, seo: null }, context, () => seen.push('x'));
    forEachRelation(attributes, null, context, () => seen.push('x'));
    expect(seen).toEqual([]);
  });
});
