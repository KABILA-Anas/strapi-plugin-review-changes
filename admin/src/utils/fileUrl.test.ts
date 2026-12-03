import { describe, expect, it } from 'vitest';
import { fileTypeLabel, toAbsoluteFileUrl } from './fileUrl';

describe('toAbsoluteFileUrl', () => {
  it('prefixes relative upload URLs with the backend URL', () => {
    expect(toAbsoluteFileUrl('/uploads/a.png', 'https://cms.test')).toBe(
      'https://cms.test/uploads/a.png',
    );
  });

  it('leaves absolute URLs from cloud providers alone', () => {
    expect(toAbsoluteFileUrl('https://cdn.test/a.png', 'https://cms.test')).toBe(
      'https://cdn.test/a.png',
    );
  });

  it('handles a missing URL', () => {
    expect(toAbsoluteFileUrl(undefined, 'https://cms.test')).toBeUndefined();
  });
});

describe('fileTypeLabel', () => {
  it('uses the extension, then the MIME subtype', () => {
    expect(fileTypeLabel('report.pdf', 'application/pdf')).toBe('PDF');
    expect(fileTypeLabel('notes', 'text/plain')).toBe('PLAI');
    expect(fileTypeLabel()).toBe('FILE');
  });
});
