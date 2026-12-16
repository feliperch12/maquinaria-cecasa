import { ShieldAlert, X } from 'lucide-react';
import { formatRoleLabel, type ImpersonatableUser } from './UserImpersonationSelect';

export interface RolePreviewBannerProps {
  impersonatedUser: ImpersonatableUser | null;
  privacyNotice?: string;
  onExitPreview: () => void;
  className?: string;
}

export function RolePreviewBanner({
  impersonatedUser,
  privacyNotice,
  onExitPreview,
  className = '',
}: RolePreviewBannerProps): React.JSX.Element | null {
  if (!impersonatedUser) {
    return null;
  }

  return (
    <div
      role="status"
      className={`no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#D97706]/35 bg-[#FEF3C7] px-4 py-2 text-xs font-semibold text-[#92400E] dark:border-[#92400E] dark:bg-[#3A270B] dark:text-[#FBBF24] lg:px-6 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          Vista previa activa: operando como{' '}
          <strong>{impersonatedUser.NOMBRE_COMPLETO}</strong> (
          {formatRoleLabel(impersonatedUser.ROL)})
          {privacyNotice ? ` · ${privacyNotice}` : ''}
        </span>
      </div>

      <button
        type="button"
        onClick={onExitPreview}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[4px] border border-[#D97706]/35 bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#92400E] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] dark:border-[#92400E] dark:bg-[#121826] dark:text-[#FBBF24] dark:hover:bg-[#192234]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Salir de vista previa</span>
      </button>
    </div>
  );
}
