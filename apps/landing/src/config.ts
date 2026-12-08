export const DOCS_URL = (import.meta.env.VITE_DOCS_URL ?? 'https://docs.octap.biz').replace(
  /\/$/,
  '',
);

export const BUSINESS_URL = import.meta.env.VITE_BUSINESS_URL ?? 'http://localhost:4000/login';
