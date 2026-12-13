import { appliedWithoutReview } from './program';

/**
 * The views of the review queue, kept in the URL as `?status=`. Pending is the default: it is what
 * a System Admin opens the page for. Requests that applied without review (a top-up within the cap,
 * an earn-rate change the Owner confirmed) are history, not decisions, so they have their own view
 * and stay out of Approved and All.
 */
export const REQUEST_VIEWS = ['pending', 'approved', 'rejected', 'auto', 'all'] as const;
export type RequestView = (typeof REQUEST_VIEWS)[number];

export const DEFAULT_REQUEST_VIEW: RequestView = 'pending';

/** The view a link asks for; anything else is the default. */
export const readRequestView = (value: string | null): RequestView =>
  (REQUEST_VIEWS as readonly string[]).includes(value ?? '')
    ? (value as RequestView)
    : DEFAULT_REQUEST_VIEW;

interface QueuedRequest {
  requestType: string;
  status: string;
  reviewedById: string | null;
}

/** Whether a request belongs in a view. */
export function inRequestView(request: QueuedRequest, view: RequestView): boolean {
  const auto = appliedWithoutReview(request);
  switch (view) {
    case 'pending':
      return request.status === 'PENDING';
    case 'approved':
      return request.status === 'APPROVED' && !auto;
    case 'rejected':
      return request.status === 'REJECTED';
    case 'auto':
      return auto;
    case 'all':
      return !auto;
  }
}

/** The queue is worked oldest first; history reads newest first. */
export const oldestFirst = (view: RequestView) => view === 'pending';

/**
 * The review queue in a view, or one request's page (`/requests/:id`, keeping the view to go back
 * to): what the dashboard, notifications and a partner's page link to. Pending requests need no
 * `status`, as it is the default.
 */
export function requestsPath(link: { id?: string; status?: RequestView } = {}): string {
  const params = new URLSearchParams();
  if (link.status && link.status !== DEFAULT_REQUEST_VIEW) params.set('status', link.status);
  const search = params.toString();
  const path = link.id ? `/requests/${encodeURIComponent(link.id)}` : '/requests';
  return search ? `${path}?${search}` : path;
}
