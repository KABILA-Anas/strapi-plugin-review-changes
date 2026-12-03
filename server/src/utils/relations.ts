import { isMorphRelation, type Attributes, type SchemaContext } from './attributes';

type AnyRecord = Record<string, any>;

/**
 * Calls `visit` for every related entry loaded in `data`, including relations inside components
 * and dynamic zones, with the uid of the related content type.
 */
export const forEachRelation = (
  attributes: Attributes,
  data: AnyRecord | null | undefined,
  context: SchemaContext,
  visit: (targetUid: string, entry: AnyRecord) => void,
): void => {
  if (!data) return;
  for (const [name, attribute] of Object.entries(attributes)) {
    const value = data[name];
    if (value === null || value === undefined) continue;
    const items: AnyRecord[] = Array.isArray(value) ? value : [value];

    if (attribute.type === 'relation' && attribute.target && !isMorphRelation(attribute)) {
      for (const entry of items)
        if (entry && typeof entry === 'object') visit(attribute.target, entry);
    } else if (attribute.type === 'component') {
      const componentAttributes = context.getComponentAttributes(attribute.component);
      if (!componentAttributes) continue;
      for (const item of items) forEachRelation(componentAttributes, item, context, visit);
    } else if (attribute.type === 'dynamiczone') {
      for (const item of items) {
        const componentAttributes = context.getComponentAttributes(item?.__component);
        if (componentAttributes) forEachRelation(componentAttributes, item, context, visit);
      }
    }
  }
};
