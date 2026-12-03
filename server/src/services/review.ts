import type { Core } from '@strapi/strapi';
import { contentTypes as contentTypeUtils, errors } from '@strapi/utils';
import type { ChangesResponse } from '../types';
import type { Attributes } from '../utils/attributes';
import { diffDocument } from '../utils/diff';
import { buildPopulate } from '../utils/populate';

// Permission conditions such as "is creator" need createdBy on the entry we check.
const PERMISSION_POPULATE = { createdBy: { fields: ['id'] } };

type AnyRow = Record<string, any>;

type PermissionChecker = {
  cannot: { read: (entity?: AnyRow) => boolean };
  sanitizeOutput: (data: AnyRow) => Promise<AnyRow>;
};

export interface GetChangesParams {
  uid: unknown;
  documentId: unknown;
  locale?: unknown;
}

const reviewService = ({ strapi }: { strapi: Core.Strapi }) => {
  const createChecker = (userAbility: unknown, uid: string): PermissionChecker =>
    strapi
      .plugin('content-manager')
      .service('permission-checker')
      .create({ userAbility, model: uid });

  const getComponentAttributes = (uid: string) =>
    (strapi.components[uid as keyof typeof strapi.components] as any)?.attributes as
      Attributes | undefined;

  const mainFields = new Map<string, string | null>();
  const getMainField = async (uid: string): Promise<string | null> => {
    if (mainFields.has(uid)) return mainFields.get(uid)!;
    let mainField: string | null = null;
    try {
      const contentType = strapi.contentTypes[uid as keyof typeof strapi.contentTypes] as any;
      const configuration = await strapi
        .plugin('content-manager')
        .service('content-types')
        .findConfiguration(contentType);
      const candidate = configuration?.settings?.mainField;
      if (typeof candidate === 'string' && contentType?.attributes?.[candidate]) {
        mainField = candidate;
      }
    } catch {
      // The label is a nice-to-have: relations still compare by documentId.
    }
    mainFields.set(uid, mainField);
    return mainField;
  };

  /** Main fields of every relation target reachable from the content type, loaded once. */
  const loadMainFields = async (attributes: Attributes, seen = new Set<string>()) => {
    for (const attribute of Object.values(attributes)) {
      if (attribute.type === 'relation' && attribute.target) {
        await getMainField(attribute.target);
      }
      const nested: string[] =
        attribute.type === 'component'
          ? [attribute.component]
          : attribute.type === 'dynamiczone'
            ? (attribute.components ?? [])
            : [];
      for (const componentUid of nested) {
        if (seen.has(componentUid)) continue;
        seen.add(componentUid);
        const componentAttributes = getComponentAttributes(componentUid);
        if (componentAttributes) await loadMainFields(componentAttributes, seen);
      }
    }
  };

  return {
    async getChanges(userAbility: unknown, params: GetChangesParams): Promise<ChangesResponse> {
      const { uid, documentId, locale } = params;
      if (typeof uid !== 'string' || typeof documentId !== 'string') {
        throw new errors.ValidationError('uid and documentId are required');
      }

      const contentType = strapi.contentTypes[uid as keyof typeof strapi.contentTypes] as any;
      if (!contentType || !contentTypeUtils.hasDraftAndPublish(contentType)) {
        throw new errors.NotFoundError(`${uid} does not use Draft & Publish`);
      }

      const checker = createChecker(userAbility, uid);
      if (checker.cannot.read()) throw new errors.ForbiddenError();

      const attributes = contentType.attributes as Attributes;
      await loadMainFields(attributes);

      const truncated: string[] = [];
      const populate = buildPopulate(
        attributes,
        {
          getComponentAttributes,
          relationFields: (target) => {
            const mainField = mainFields.get(target);
            return mainField && mainField !== 'documentId'
              ? ['documentId', mainField]
              : ['documentId'];
          },
        },
        truncated,
      );

      const query = {
        documentId,
        ...(typeof locale === 'string' && locale ? { locale } : {}),
        populate: { ...populate, ...PERMISSION_POPULATE },
      };
      const documents = strapi.documents(uid as any) as any;
      const [draft, published] = await Promise.all([
        documents.findOne({ ...query, status: 'draft' }),
        documents.findOne({ ...query, status: 'published' }),
      ]);

      if (!draft) throw new errors.NotFoundError('Document not found');
      if (checker.cannot.read(draft)) throw new errors.ForbiddenError();
      if (!published) return { status: 'draft', changes: [], truncated };

      const [safeDraft, safePublished] = await Promise.all([
        checker.sanitizeOutput(draft),
        checker.sanitizeOutput(published),
      ]);

      const changes = diffDocument(attributes, safeDraft, safePublished, {
        getComponentAttributes,
      });

      return { status: changes.length > 0 ? 'modified' : 'published', changes, truncated };
    },
  };
};

export default reviewService;
