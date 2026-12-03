import { describe, expect, it } from 'vitest';
import { getReviewTarget } from './editView';

const modified = {
  documentId: 'doc1',
  status: 'modified',
  locale: 'en',
  updatedAt: '2026-12-03T10:00:00.000Z',
};

describe('getReviewTarget', () => {
  it('uses the documentId Strapi passes on collection types', () => {
    expect(getReviewTarget({ activeTab: 'draft', documentId: 'doc1', document: modified })).toEqual(
      {
        documentId: 'doc1',
        locale: 'en',
        version: '2026-12-03T10:00:00.000Z',
      },
    );
  });

  it("falls back to the document's own id on single types", () => {
    expect(
      getReviewTarget({ activeTab: 'draft', documentId: undefined, document: modified }),
    ).toEqual(expect.objectContaining({ documentId: 'doc1' }));
  });

  it('returns null when there is nothing to review', () => {
    expect(getReviewTarget({ activeTab: 'published', document: modified })).toBeNull();
    expect(getReviewTarget({ activeTab: null, document: modified })).toBeNull();
    expect(
      getReviewTarget({ activeTab: 'draft', document: { ...modified, status: 'draft' } }),
    ).toBeNull();
    expect(getReviewTarget({ activeTab: 'draft', document: undefined })).toBeNull();
  });

  it('handles non-localized content types', () => {
    const { locale: _, ...withoutLocale } = modified;
    expect(getReviewTarget({ activeTab: 'draft', document: withoutLocale })?.locale).toBeNull();
  });
});
