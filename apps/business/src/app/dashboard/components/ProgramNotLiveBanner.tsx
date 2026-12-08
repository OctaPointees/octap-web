import { Link, useLocation } from 'react-router';
import { Info } from 'phosphor-react';
import { pageOf } from '@/app/assistant/domain/openPage';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath, programSettingsPath } from '@/app/organization/utils';
import { setupStage } from '@/app/settings/domain/program';
import { useProgramRequests } from '@/app/settings/hooks/useProgramRequests';
import { notLiveBanner } from '../domain/setup';

/**
 * "Your program isn't live yet" above every page but the dashboard and Settings (O-8), until the
 * points rules are live, so Vouchers, Campaigns and Members don't look ready when they aren't.
 */
export function ProgramNotLiveBanner() {
  const { organization, owner, slug } = useOrganization();
  const requests = useProgramRequests();
  const page = pageOf(useLocation().pathname);
  // Nothing while the requests load: the banner would flash for a live program's pages otherwise.
  if (!organization.program && requests.isPending) return null;
  const banner = notLiveBanner(setupStage(organization.program, requests.data), page, owner);
  if (!banner) return null;

  const link =
    banner.action === 'rules'
      ? { to: programSettingsPath(slug), label: 'Set points rules' }
      : { to: organizationPath(slug), label: 'See setup' };
  return (
    <div role="status" className="alert alert-soft alert-info mt-4 text-sm">
      <Info size={20} aria-hidden />
      <div>
        <span className="font-medium">{banner.title}.</span>{' '}
        <span className="opacity-80">{banner.detail}</span>
      </div>
      <Link to={link.to} className="btn btn-sm">
        {link.label}
      </Link>
    </div>
  );
}
