import { RefreshCw } from 'lucide-react';

export type ConnectionStatusMode = 'online' | 'sheets-readonly' | 'readonly' | 'local';

export interface ConnectionStatusDotProps {
  mode: ConnectionStatusMode;
  title?: string;
  className?: string;
  showSyncButton?: boolean;
  isSyncing?: boolean;
  onSync?: () => void;
}

const CONNECTION_META: Record<
  ConnectionStatusMode,
  { label: string; dotClass: string; textClass: string }
> = {
  online: {
    label: 'Google Sheets · En línea',
    dotClass: 'bg-[#499443]',
    textClass: 'text-[#26292B] dark:text-[#F1F5F9]',
  },
  'sheets-readonly': {
    label: 'Google Sheets — Solo lectura',
    dotClass: 'bg-[#D97706]',
    textClass: 'text-[#92400E] dark:text-[#FBBF24]',
  },
  readonly: {
    label: 'Modo consulta',
    dotClass: 'bg-[#D97706]',
    textClass: 'text-[#92400E] dark:text-[#FBBF24]',
  },
  local: {
    label: 'Modo local (demo)',
    dotClass: 'bg-[#499443]',
    textClass: 'text-[#58595B] dark:text-[#94A3B8]',
  },
};

export function ConnectionStatusDot({
  mode,
  title,
  className = '',
  showSyncButton = false,
  isSyncing = false,
  onSync,
}: ConnectionStatusDotProps): React.JSX.Element {
  const meta = CONNECTION_META[mode];

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <span
        role="status"
        title={title ?? meta.label}
        className={`inline-flex h-8 min-w-0 flex-1 items-center gap-2 whitespace-nowrap rounded-full border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 text-xs font-medium dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] ${meta.textClass}`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
        />
        <span className="truncate">{meta.label}</span>
      </span>

      {showSyncButton && onSync ? (
        <button
          type="button"
          onClick={onSync}
          disabled={isSyncing}
          title="Sincronizar con Google Sheets"
          aria-label="Sincronizar con Google Sheets"
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-2.5 text-[11px] font-medium text-[#003557] transition-colors hover:border-[#176180] disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:border-[#1E7A9E]"
        >
          <RefreshCw
            className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Sincronizar</span>
        </button>
      ) : null}
    </div>
  );
}
