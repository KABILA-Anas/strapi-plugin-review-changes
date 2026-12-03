import { useRBAC } from '@strapi/strapi/admin';
import { READ_ACTION } from '../pluginId';

const PERMISSIONS = [{ action: READ_ACTION, subject: null }];

/** Whether the current user's role has the plugin's "Review changes" permission. */
export const useCanReview = (): boolean => {
  const { allowedActions, isLoading } = useRBAC(PERMISSIONS);
  return !isLoading && Boolean(allowedActions.canRead);
};
