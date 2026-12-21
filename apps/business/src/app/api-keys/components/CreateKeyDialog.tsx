import { useId, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Flask,
  Globe,
  PencilSimpleLine,
  Warning,
  type Icon,
} from 'phosphor-react';
import type { ApiCredentialEnvironment } from '@octap/services';
import { Button, Modal, notify } from '@octap/shared/components';
import { DocsLink } from '@/components/shared/DocsLink';
import { TextInput } from '@/components/shared/Controls';
import { DOCS } from '@/components/layout/docs';
import { useLicenseFeature } from '@/app/billing/hooks/useLicense';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { cn } from '@/utils/cn';
import { OrganizationIdRow } from '@/app/organization/components/OrganizationIdRow';
import { API_BASE_URL, defaultKeyChoice, type KeyScope as Scope } from '../domain/keys';
import { useCreateApiKey } from '../hooks/useApiKeys';
import { t } from '@octap/shared/i18n';

interface Option<Value> {
  value: Value;
  label: string;
  hint: string;
  icon: Icon;
}

const ENVIRONMENTS: Option<ApiCredentialEnvironment>[] = [
  {
    value: 'LIVE',
    get label() {
      return t('api-keys.createKeyDialog.live');
    },
    get hint() {
      return t('api-keys.createKeyDialog.earnsAndRedeemsRealPointsFor');
    },

    icon: Globe,
  },
  {
    value: 'SANDBOX',
    get label() {
      return t('api-keys.createKeyDialog.sandbox');
    },
    get hint() {
      return t('api-keys.createKeyDialog.forTestingNeverTouchesRealPoints');
    },

    icon: Flask,
  },
];

const ACCESS: Option<Scope>[] = [
  {
    value: 'read',
    get label() {
      return t('api-keys.createKeyDialog.readOnly');
    },
    get hint() {
      return t('api-keys.createKeyDialog.checkBalancesTransactionsAndThePoints');
    },

    icon: Eye,
  },
  {
    value: 'write',
    get label() {
      return t('api-keys.createKeyDialog.readAndWrite');
    },
    get hint() {
      return t('api-keys.createKeyDialog.alsoEarnAndRedeemPointsAnd');
    },

    icon: PencilSimpleLine,
  },
];

/** One choice in a group of radio cards. */
function OptionCard<Value extends string>({
  name,
  option: { value, label, hint, icon: OptionIcon },
  selected,
  locked = false,
  lockedHint,
  onSelect,
}: {
  name: string;
  option: Option<Value>;
  selected: boolean;
  locked?: boolean;
  lockedHint?: string;
  onSelect: (value: Value) => void;
}) {
  return (
    <label
      className={cn('flex gap-3 rounded-field border p-3 transition-colors', {
        'border-primary bg-primary/10': selected,
        'border-base-300': !selected,
        'cursor-pointer hover:border-base-content/30': !selected && !locked,
        'cursor-not-allowed opacity-50': locked,
      })}
    >
      <input
        type="radio"
        name={name}
        className="radio radio-primary radio-sm mt-0.5"
        checked={selected}
        disabled={locked}
        onChange={() => onSelect(value)}
      />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <OptionIcon size={14} aria-hidden />
          {label}
        </span>
        <span className="mt-0.5 block text-xs opacity-65">{locked ? lockedHint : hint}</span>
      </span>
    </label>
  );
}

/** Says "Copied" only once the clipboard has really taken the secret. */
export function CopySecret({ value, noun }: { value: string; noun?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (cause) {
      notify.error(
        cause,
        t('api-keys.createKeyDialog.couldNotCopyTheNounSelect', {
          noun: noun ?? t('api-keys.createKeyDialog.keyNoun'),
        }),
      );
    }
  };

  return (
    <Button className="btn-primary btn-sm min-w-24 shrink-0" onClick={() => void copy()}>
      <span className="flex items-center gap-1.5">
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
        {copied ? t('api-keys.createKeyDialog.copied') : t('api-keys.createKeyDialog.copy')}
      </span>
    </Button>
  );
}

/**
 * Creates a key, then shows its secret in the same dialog. The secret can't be shown again, so the
 * dialog stays open until the user confirms they stored it, and is cleared once it has closed.
 */
export function CreateKeyDialog({
  open,
  onCreated,
  onClose,
}: {
  open: boolean;
  /** Once the secret has been stored and the dialog is closing. */
  onCreated: (id: string) => void;
  onClose: () => void;
}) {
  const { owner } = useOrganization();
  const create = useCreateApiKey();
  const formId = useId();
  const [name, setName] = useState('');
  // Core refuses every call made with a sandbox key when the plan lacks sandbox, so don't make one.
  const sandboxIncluded = useLicenseFeature('sandbox');
  // Null until the user picks: the default follows the role and plan, which may load after opening.
  const initial = defaultKeyChoice(owner, sandboxIncluded);
  const [pickedEnvironment, setEnvironment] = useState<ApiCredentialEnvironment | null>(null);
  const [pickedScope, setScope] = useState<Scope | null>(null);
  const environment = pickedEnvironment ?? initial.environment;
  const scope = pickedScope ?? initial.scope;
  const [stored, setStored] = useState(false);
  const [warned, setWarned] = useState(false);
  const issued = create.data;
  // Core keeps live write keys for the Owner; anyone may create a sandbox write key.
  const writeLocked = !owner && environment === 'LIVE';

  const chooseEnvironment = (next: ApiCredentialEnvironment) => {
    setEnvironment(next);
    if (!owner && next === 'LIVE') setScope('read');
  };

  const finish = () => {
    if (issued) onCreated(issued.id);
    onClose();
  };
  const requestClose = () => {
    // Closing now could lose a key that has already been created.
    if (create.isPending) return;
    if (issued && !stored) setWarned(true);
    else finish();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && requestClose()}
      onExited={() => {
        setName('');
        setEnvironment(null);
        setScope(null);
        setStored(false);
        setWarned(false);
        create.reset();
      }}
      title={
        issued
          ? t('api-keys.createKeyDialog.copyYourApiKey')
          : t('api-keys.createKeyDialog.createApiKey')
      }
      description={
        issued
          ? t('api-keys.createKeyDialog.nameIsReadyThisIsThe', {
              name: issued.name,
            })
          : t('api-keys.createKeyDialog.nameItAfterWhereItWill')
      }
      footer={
        issued ? (
          <Button className="btn-primary" disabled={!stored} onClick={finish}>
            {t('api-keys.createKeyDialog.done')}
          </Button>
        ) : (
          <>
            <Button className="btn-ghost" disabled={create.isPending} onClick={onClose}>
              {t('api-keys.createKeyDialog.cancel')}
            </Button>
            <Button
              type="submit"
              form={formId}
              className="btn-primary"
              disabled={!name.trim()}
              loading={create.isPending}
            >
              {t('api-keys.createKeyDialog.createKey')}
            </Button>
          </>
        )
      }
    >
      {issued ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3 rounded-field border border-primary/30 bg-primary/5 p-4">
            <code className="min-w-0 flex-1 font-mono text-sm break-all select-all">
              {issued.rawKey}
            </code>
            <CopySecret value={issued.rawKey} />
          </div>
          <p className="flex items-start gap-2 text-sm opacity-75">
            <Warning size={16} className="mt-0.5 shrink-0" aria-hidden />
            {t('api-keys.createKeyDialog.keepItOnYourServerNever')}
          </p>
          <OrganizationIdRow hint={t('api-keys.createKeyDialog.organizationIdHint')} />
          {issued.environment === 'SANDBOX' && (
            <p className="flex items-start gap-2 text-sm opacity-75">
              <Flask size={16} className="mt-0.5 shrink-0" aria-hidden />
              {t('api-keys.createKeyDialog.thisIsASandboxKeyIts')}
            </p>
          )}
          <div className="flex flex-col gap-2 rounded-field bg-base-200 p-3 text-sm">
            <p>
              <span className="font-medium">{t('api-keys.createKeyDialog.next')}</span>{' '}
              {t('api-keys.createKeyDialog.setItAs')} <code>OCTAP_API_KEY</code>{' '}
              {t('api-keys.createKeyDialog.onYourServerAndSendRequests')}{' '}
              <code>{API_BASE_URL}</code>.
            </p>
            <div>
              <DocsLink href={DOCS.quickstart}>
                {t('api-keys.createKeyDialog.backendQuickstart')}
              </DocsLink>
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="checkbox checkbox-primary checkbox-sm"
              checked={stored}
              onChange={(event) => setStored(event.target.checked)}
            />
            {t('api-keys.createKeyDialog.iveStoredThisKeySomewhereSafe')}
          </label>
          {warned && !stored && (
            <p role="alert" className="text-sm text-error">
              {t('api-keys.createKeyDialog.storeTheKeyBeforeClosingIt')}
            </p>
          )}
        </div>
      ) : (
        <form
          id={formId}
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim() && !create.isPending)
              create.mutate({ name: name.trim(), scope, environment });
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            {t('api-keys.createKeyDialog.keyName')}
            <TextInput
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={
                environment === 'SANDBOX'
                  ? t('api-keys.createKeyDialog.eGLocalDevelopment')
                  : t('api-keys.createKeyDialog.eGProductionBackend')
              }
              maxLength={100}
            />
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm">{t('api-keys.createKeyDialog.environment')}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {ENVIRONMENTS.map((option) => (
                <OptionCard
                  key={option.value}
                  name={`${formId}-environment`}
                  option={option}
                  selected={environment === option.value}
                  locked={option.value === 'SANDBOX' && !sandboxIncluded}
                  lockedHint={
                    owner
                      ? t('api-keys.createKeyDialog.sandboxKeysArentInYourPlan')
                      : t('api-keys.createKeyDialog.sandboxKeysArentInYourPlan2')
                  }
                  onSelect={chooseEnvironment}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm">{t('api-keys.createKeyDialog.access')}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {ACCESS.map((option) => (
                <OptionCard
                  key={option.value}
                  name={`${formId}-access`}
                  option={option}
                  selected={scope === option.value}
                  locked={option.value === 'write' && writeLocked}
                  lockedHint={
                    sandboxIncluded
                      ? t('api-keys.createKeyDialog.onlyTheOwnerCanCreateA')
                      : t('api-keys.createKeyDialog.onlyTheOwnerCanCreateA2')
                  }
                  onSelect={setScope}
                />
              ))}
            </div>
          </fieldset>
        </form>
      )}
    </Modal>
  );
}
