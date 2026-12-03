/**
 * Same rule as Strapi's own Media Library: files stored by the local provider have a relative URL
 * (`/uploads/…`), served by the backend, which may run on another origin than the admin panel.
 */
export const toAbsoluteFileUrl = (
  url: string | undefined,
  backendUrl: string | undefined = (globalThis as any).window?.strapi?.backendURL,
): string | undefined => (url && url.startsWith('/') ? `${backendUrl ?? ''}${url}` : url);

/** Short label for a file without a preview: its extension, or its MIME subtype. */
export const fileTypeLabel = (name?: string, mime?: string): string => {
  const extension = name?.includes('.') ? name.split('.').pop() : undefined;
  const label = extension || mime?.split('/').pop() || 'file';
  return label.slice(0, 4).toUpperCase();
};
