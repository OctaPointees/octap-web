import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CaretRight, type Icon } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { Loader } from '@/components/shared/Loader';
import { fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';

interface ItemListProps {
  /** What the list is of, such as "vouchers". */
  noun: string;
  ids: string[];
  /** Where all of them are. */
  to: string;
  isPending: boolean;
  isError: boolean;
  isRetrying: boolean;
  onRetry: () => void;
  /** One item's card, or null when there is none with this id for this user. */
  renderItem: (id: string) => ReactNode;
}

/** Items shown before "and N more". */
const SHOWN_ITEMS = 4;

/**
 * Cards for items the assistant named by id. The console loads them with the user's own access, so a
 * saved chat shows them as they are now, and an id that isn't there says so.
 */
export function ItemList({
  noun,
  ids,
  to,
  isPending,
  isError,
  isRetrying,
  onRetry,
  renderItem,
}: ItemListProps) {
  if (isPending)
    return (
      <Loader
        variant="dots"
        size="sm"
        label={t('components.itemList.loadingNoun', {
          noun: noun,
        })}
        className="my-2"
      />
    );
  if (isError)
    return (
      <div className="my-2 flex items-center justify-between gap-2 rounded-field bg-base-200 px-3 py-2 text-xs">
        <span className="opacity-70">
          {t('components.itemList.couldntLoadTheseNoun', {
            noun: noun,
          })}
        </span>
        <Button className="btn-ghost btn-xs min-w-0" loading={isRetrying} onClick={onRetry}>
          {t('components.itemList.tryAgain')}
        </Button>
      </div>
    );

  const hidden = ids.length - SHOWN_ITEMS;
  return (
    <div className="my-2 overflow-hidden rounded-field bg-base-200">
      <ul className="divide-y divide-base-300">
        {ids.slice(0, SHOWN_ITEMS).map((id) => (
          <li key={id}>
            {renderItem(id) ?? (
              <p className="px-3 py-2 text-xs opacity-60">
                {t('components.itemList.oneOfTheseNounIsGone', {
                  noun: noun,
                })}
              </p>
            )}
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <Link
          className="block border-t border-base-300 px-3 py-1.5 text-xs opacity-70 hover:opacity-100"
          to={to}
        >
          {t('components.itemList.andHiddenMore', {
            hidden: fmtNumber(hidden),
          })}
        </Link>
      )}
    </div>
  );
}

interface ItemCardProps {
  /** What the item is, the same icon as its page in the sidebar. */
  icon: Icon;
  to: string;
  title: string;
  badge: ReactNode;
  details: string[];
}

/** One item: its name, where it stands, and a line or two about it. Opens it in the console. */
export function ItemCard({ icon: ItemIcon, to, title, badge, details }: ItemCardProps) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 px-3 py-2 outline-none hover:bg-base-300 focus-visible:bg-base-300"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ItemIcon size={18} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium">{title}</span>
          {badge}
        </span>
        {details.map((detail) => (
          <span key={detail} className="block truncate text-xs opacity-60">
            {detail}
          </span>
        ))}
      </span>
      <CaretRight size={14} className="shrink-0 opacity-50" aria-hidden />
    </Link>
  );
}
