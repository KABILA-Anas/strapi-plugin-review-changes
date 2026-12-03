/**
 * The only file that touches Strapi's `unstable_*` admin hooks. If Strapi renames them, fix it here.
 */
import { useMemo } from 'react';
import { unstable_useDocumentLayout } from '@strapi/strapi/admin';

export interface Labels {
  /** Label of a field, as editors see it in the edit view. */
  field: (name: string, componentUid?: string) => string;
  /** Position of a top-level field in the edit view. */
  order: (name: string) => number;
  /** Display name of a component. */
  component: (uid: string) => string;
}

const flatten = (value: unknown): any[] =>
  Array.isArray(value) ? value.flatMap(flatten) : value ? [value] : [];

const labelsOf = (layout: unknown) => {
  const labels = new Map<string, { label: string; order: number }>();
  flatten(layout).forEach((field, order) => {
    if (typeof field?.name === 'string') {
      labels.set(field.name, { label: field.label || field.name, order });
    }
  });
  return labels;
};

const fallbackComponentName = (uid: string) => {
  const name = uid.split('.').pop() ?? uid;
  return name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');
};

export const useLabels = (model: string): Labels => {
  const { edit } = unstable_useDocumentLayout(model) as any;

  return useMemo(() => {
    const top = labelsOf(edit?.layout);
    const components = new Map<string, ReturnType<typeof labelsOf>>();
    const componentLayouts: Record<string, any> = edit?.components ?? {};

    return {
      field: (name, componentUid) => {
        if (!componentUid) return top.get(name)?.label ?? name;
        if (!components.has(componentUid)) {
          components.set(componentUid, labelsOf(componentLayouts[componentUid]?.layout));
        }
        return components.get(componentUid)!.get(name)?.label ?? name;
      },
      order: (name) => top.get(name)?.order ?? Number.MAX_SAFE_INTEGER,
      component: (uid) =>
        componentLayouts[uid]?.settings?.displayName || fallbackComponentName(uid),
    };
  }, [edit]);
};
