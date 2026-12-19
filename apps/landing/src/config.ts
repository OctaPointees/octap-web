const url = (value: string | undefined, fallback: string) => (value || fallback).replace(/\/$/, '');

export const DOCS_URL = url(import.meta.env.VITE_DOCS_URL, 'https://docs.octap.biz');

/** The business console. Its sign-in page is its root (`/login` only redirects there). */
export const BUSINESS_URL = url(import.meta.env.VITE_BUSINESS_URL, 'https://dash.octap.biz');

/** The member portal, where customers see their points and vouchers at every business. */
export const MEMBER_URL = url(import.meta.env.VITE_MEMBER_URL, 'https://me.octap.biz');

/** Core's API, for the plans page's public catalogue (`GET /v1/license-plans`; Core allows any origin). */
export const CORE_API_URL = url(import.meta.env.VITE_CORE_API_URL, 'https://api.octap.biz');
