import { Toast } from '@base-ui/react/toast';
import { fmt, t } from '../../i18n';

/** The one toast queue for an app: `ToasterProvider` renders it, `notify` adds to it. */
export const toastManager = Toast.createToastManager();

/** Any error carrying an HTTP status, such as the SDK's `OctapError` (null when offline). */
const statusOf = (error: unknown) => {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' ? status : undefined;
};

/**
 * Core's 409 `ORGANIZATION_CLOSING` (#19): the organization is closing, so nothing new is earned,
 * started or bought. Its date comes as `closesAt`, shown in the reader's language.
 */
const closingDate = (error: unknown) => {
  const body = (error as { body?: unknown } | null)?.body as
    { code?: unknown; closesAt?: unknown } | null | undefined;
  return body?.code === 'ORGANIZATION_CLOSING' && typeof body.closesAt === 'string'
    ? body.closesAt
    : undefined;
};

/** Short-lived results of an action. Page-blocking problems belong inline, not here. */
export const notify = {
  success: (title: string, description?: string) =>
    toastManager.add({ title, description, type: 'success' }),
  info: (title: string, description?: string) =>
    toastManager.add({ title, description, type: 'info' }),
  warning: (title: string, description?: string) =>
    toastManager.add({ title, description, type: 'warning' }),
  error: (error: unknown, title = t('components.notify.somethingWentWrong')) => {
    const status = statusOf(error);
    const closesAt = closingDate(error);
    if (closesAt)
      return toastManager.add({
        title,
        description: t('components.notify.organizationClosing', { date: fmt.dateTime(closesAt) }),
        type: 'warning',
        priority: 'high',
      });
    // 402: the organization's license refuses it. Core's message says which limit or
    // feature; it's a plan to change, not a fault.
    if (status === 402)
      return toastManager.add({
        title: t('components.notify.titleNotInYourPlan', {
          title: title,
        }),
        description: t('components.notify.seePlanAndBilling', {
          message: error instanceof Error ? error.message : String(error),
        }),
        type: 'warning',
        priority: 'high',
      });
    return toastManager.add({
      title: status ? `${title} (${status})` : title,
      description: error instanceof Error ? error.message : String(error),
      type: 'error',
      priority: 'high',
    });
  },
};
