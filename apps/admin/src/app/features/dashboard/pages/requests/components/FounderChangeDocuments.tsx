import { useEffect, useState } from 'react';
import { consoleCredentials, useAuth } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import type { ChangeRequest } from '../types';

interface Document {
  id: string;
  mimetype: string;
  size: number;
}

/** The documents Core listed in a founder change's payload. */
function documentsOf(request: ChangeRequest): Document[] {
  const payload = (request.payload ?? {}) as { documents?: unknown };
  if (!Array.isArray(payload.documents)) return [];
  return payload.documents.filter(
    (item): item is Document =>
      !!item && typeof item === 'object' && typeof (item as Document).id === 'string',
  );
}

const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

/**
 * The documents of a founder change, each fetched only when the System Admin asks for it: each read
 * is audited, and the files go once the change ends (applied, rejected or cancelled).
 */
export function FounderChangeDocuments({ request }: { request: ChangeRequest }) {
  const documents = documentsOf(request);
  if (documents.length === 0) return null;
  return (
    <section
      aria-label={t('requests.founderChangeDocuments.title')}
      className="flex flex-col gap-3 rounded-box border border-base-300 p-3 text-sm"
    >
      <h3 className="font-semibold">{t('requests.founderChangeDocuments.title')}</h3>
      <p className="opacity-70">{t('requests.founderChangeDocuments.hint')}</p>
      <ul className="flex flex-col gap-3">
        {documents.map((document, index) => (
          <DocumentFile
            key={document.id}
            requestId={request.id}
            document={document}
            label={t('requests.founderChangeDocuments.document', { number: index + 1 })}
          />
        ))}
      </ul>
    </section>
  );
}

function DocumentFile({
  requestId,
  document,
  label,
}: {
  requestId: string;
  document: Document;
  label: string;
}) {
  const { apiBaseUrl, getAccessToken } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error' | 'gone'>('idle');
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  async function load() {
    setState('loading');
    try {
      const credentials = consoleCredentials(getAccessToken());
      const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
      const response = await fetch(
        `${base}/v1/platform/change-requests/${encodeURIComponent(requestId)}/documents/${encodeURIComponent(document.id)}`,
        { cache: 'no-store', credentials: credentials.credentials, headers: credentials.headers },
      );
      if (response.status === 404) return setState('gone');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setUrl(URL.createObjectURL(await response.blob()));
      setState('idle');
    } catch {
      setState('error');
    }
  }

  return (
    <li className="grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">{label}</span>
        <span className="text-xs opacity-65">
          {document.mimetype === 'application/pdf'
            ? 'PDF'
            : document.mimetype.replace('image/', '').toUpperCase()}
          , {kb(document.size)}
        </span>
        {!url && (
          <button
            type="button"
            className="btn btn-sm"
            disabled={state === 'loading' || state === 'gone'}
            onClick={() => void load()}
          >
            {state === 'gone'
              ? t('requests.founderChangeDocuments.deleted')
              : state === 'error'
                ? t('dashboard.verifications.couldNotLoadRetry')
                : state === 'loading'
                  ? t('dashboard.verifications.loadingPhoto')
                  : t('requests.founderChangeDocuments.show')}
          </button>
        )}
      </div>
      {url &&
        (document.mimetype === 'application/pdf' ? (
          <iframe
            src={url}
            title={label}
            className="h-[70vh] w-full rounded-field border border-base-300 bg-base-100"
          />
        ) : (
          <img
            src={url}
            alt={label}
            className="max-h-[70vh] w-full rounded-field border border-base-300 object-contain"
          />
        ))}
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="link text-xs">
          {t('dashboard.verifications.openInNewTab')}
        </a>
      )}
    </li>
  );
}
