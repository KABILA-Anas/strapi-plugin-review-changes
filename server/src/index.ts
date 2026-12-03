import type { Core } from '@strapi/strapi';
import reviewController from './controllers/review';
import { PLUGIN_ID } from './pluginId';
import routes from './routes';
import reviewService from './services/review';

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.admin?.services.permission.actionProvider.registerMany([
      {
        section: 'plugins',
        displayName: 'Review changes',
        uid: 'read',
        pluginName: PLUGIN_ID,
      },
    ]);
  },
  controllers: { review: reviewController },
  services: { review: reviewService },
  routes,
};
