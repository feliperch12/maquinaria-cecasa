export type ConnectionStatusMode = 'online' | 'readonly' | 'local';

export interface ConnectionStatusDotProps {
  mode: ConnectionStatusMode;
  title?: string;
  className?: string;
}

const CONNECTION_META: Record<
  ConnectionStatusMode,
  { label: string; dotClass: string; textClass: string }
> = {
  online: {
    label: 'En línea',
    dotClass: 'bg-[#499443]',
    textClass: 'text-[#26292B] dark:text-[#F1F5F9]',
  },
  readonly: {
    label: 'Modo consulta',
    dotClass: 'bg-[#D97706]',
    textClass: 'text-[#92400E] dark:text-[#FBBF24]',
  },
  local: {
    label: 'Entorno local',
    dotClass: 'bg-[#58595B] dark:bg-[#94A3B8]',
    textClass: 'text-[#58595B] dark:text-[#94A3B8]',
  },
};

export function ConnectionStatusDot({
  mode,
  title,
  className = '',
}: ConnectionStatusDotProps): React.JSX.Element {
  const meta = CONNECTION_META[mode];

  return (
    <span
      role="status"
      title={title ?? meta.label}
      className={`inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 text-xs font-medium dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] ${meta.textClass} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
      />
      <span>{meta.label}</span>
    </span>
  );
}
