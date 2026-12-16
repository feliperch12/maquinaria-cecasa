import { Lock } from 'lucide-react';

export interface ReadOnlyBannerProps {
  visible: boolean;
  message?: string;
  className?: string;
}

export function ReadOnlyBanner({
  visible,
  message = 'Modo consulta activo: los cambios están temporalmente deshabilitados.',
  className = '',
}: ReadOnlyBannerProps): React.JSX.Element | null {
  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      className={`no-print flex items-center gap-2 border-b border-[#D97706]/25 bg-[#FEF3C7]/60 px-4 py-2 text-xs font-medium text-[#92400E] dark:border-[#92400E]/60 dark:bg-[#3A270B]/70 dark:text-[#FCD34D] lg:px-6 ${className}`}
    >
      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
