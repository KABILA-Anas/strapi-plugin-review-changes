import type { Core } from '@strapi/strapi';
import { PLUGIN_ID } from '../pluginId';

const reviewController = ({ strapi }: { strapi: Core.Strapi }) => ({
  async changes(ctx: any) {
    const { uid, documentId, locale } = ctx.query;
    ctx.body = await strapi
      .plugin(PLUGIN_ID)
      .service('review')
      .getChanges(ctx.state.userAbility, { uid, documentId, locale });
  },
});

export default reviewController;
