import { describe, expect, it } from 'vitest';
import type { Attributes } from './attributes';
import { buildPopulate, MEDIA_FIELDS, type PopulateContext } from './populate';

const components: Record<string, Attributes> = {
  'shared.seo': { metaTitle: { type: 'string' }, image: { type: 'media' } },
  'shared.plain': { text: { type: 'string' } },
  'shared.loop': { child: { type: 'component', component: 'shared.loop' } },
};

const context: PopulateContext = {
  getComponentAttributes: (uid) => components[uid],
  relationFields: (target) => ['documentId', target === 'api::tag.tag' ? 'name' : 'title'],
};

describe('buildPopulate', () => {
  it('loads relations and media with identifying fields only, and skips scalars', () => {
    expect(
      buildPopulate(
        {
          title: { type: 'string' },
          tags: { type: 'relation', relation: 'manyToMany', target: 'api::tag.tag' },
          cover: { type: 'media' },
          createdBy: { type: 'relation', relation: 'oneToOne', target: 'admin::user' },
          localizations: { type: 'relation', relation: 'oneToMany', target: 'api::page.page' },
        },
        context,
      ),
    ).toEqual({
      tags: { fields: ['documentId', 'name'] },
      cover: { fields: MEDIA_FIELDS },
    });
  });

  it('populates nested components and dynamic zones', () => {
    expect(
      buildPopulate(
        {
          seo: { type: 'component', component: 'shared.seo' },
          sections: { type: 'dynamiczone', components: ['shared.seo', 'shared.plain'] },
        },
        context,
      ),
    ).toEqual({
      seo: { populate: { image: { fields: MEDIA_FIELDS } } },
      sections: {
        on: {
          'shared.seo': { populate: { image: { fields: MEDIA_FIELDS } } },
          'shared.plain': true,
        },
      },
    });
  });

  it('stops at the maximum depth and reports the truncated path', () => {
    const truncated: string[] = [];
    buildPopulate(
      { loop: { type: 'component', component: 'shared.loop' } },
      { ...context, maxDepth: 2 },
      truncated,
    );
    expect(truncated).toEqual(['loop.child.child']);
  });
});
