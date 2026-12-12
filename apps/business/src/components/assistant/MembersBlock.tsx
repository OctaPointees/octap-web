import { useContext } from 'react';
import { Link } from 'react-router';
import { initials } from '@/app/members/components/initials';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { fmtNumber } from '@/utils/format';
import { OpenMemberContext } from './contexts';
import type { MemberItem } from './readers';
import { t } from '@octap/shared/i18n';

/** Members shown before "and N more". */
const SHOWN_MEMBERS = 10;

/**
 * Members as a compact list with their initials, like the Members page. Each opens the member
 * panel; past the first ten, the rest are a count that links to the Members page.
 */
export function MembersBlock({ members }: { members: MemberItem[] }) {
  const openMember = useContext(OpenMemberContext);
  const { slug } = useOrganization();
  const hidden = members.length - SHOWN_MEMBERS;
  return (
    <div className="my-2 overflow-hidden rounded-field bg-base-200">
      <ul className="divide-y divide-base-300">
        {members.slice(0, SHOWN_MEMBERS).map((member) => {
          const row = (
            <>
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary"
              >
                {initials(member.name)}
              </span>
              <span className="min-w-0 flex-1 truncate">{member.name}</span>
              {member.detail && (
                <span className="shrink-0 text-xs opacity-60 tabular-nums">{member.detail}</span>
              )}
            </>
          );
          return (
            <li key={member.id}>
              {openMember ? (
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-1.5 text-left outline-none hover:bg-base-300 focus-visible:bg-base-300"
                  onClick={() => openMember(member.id)}
                >
                  {row}
                </button>
              ) : (
                <div className="flex items-center gap-2.5 px-3 py-1.5">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <Link
          className="block border-t border-base-300 px-3 py-1.5 text-xs opacity-70 hover:opacity-100"
          to={organizationPath(slug, 'members')}
        >
          {t('components.membersBlock.andHiddenMoreOnTheMembers', {
            hidden: fmtNumber(hidden),
          })}
        </Link>
      )}
    </div>
  );
}
