import type { ReactNode } from 'react';

export type KpiSemanticTone = 'primary' | 'success' | 'warning' | 'error';

export interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  badge?: string;
  tone?: KpiSemanticTone;
  icon?: ReactNode;
  className?: string;
}

const TOP_BAR_CLASSES: Record<KpiSemanticTone, string> = {
  primary: 'bg-[#003557] dark:bg-[#1E7A9E]',
  success: 'bg-[#499443]',
  warning: 'bg-[#D97706]',
  error: 'bg-[#C62828]',
};

const BADGE_CLASSES: Record<KpiSemanticTone, string> = {
  primary:
    'bg-[#EDF4F8] text-[#003557] border border-[#003557]/20 dark:bg-[#0F273B] dark:text-[#BAE6FD] dark:border-[#1E7A9E]/35',
  success:
    'bg-[#499443]/15 text-[#499443] border border-[#499443]/30 dark:bg-[#132A19] dark:text-[#86EFAC]',
  warning:
    'bg-[#D97706]/15 text-[#D97706] border border-[#D97706]/30 dark:bg-[#2B1E0A] dark:text-[#FCD34D]',
  error:
    'bg-[#C62828]/15 text-[#C62828] border border-[#C62828]/30 dark:bg-[#2D1216] dark:text-[#FCA5A5]',
};

export function KpiCard({
  title,
  value,
  subtitle,
  badge,
  tone = 'primary',
  icon,
  className = '',
}: KpiCardProps): React.JSX.Element {
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] ${className}`}
    >
      <div className={`h-[3px] w-full shrink-0 ${TOP_BAR_CLASSES[tone]}`} />
      <div className="flex flex-1 flex-col justify-between gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="truncate whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.04em] text-[#58595B] dark:text-[#94A3B8]">
            {title}
          </h2>
          {icon ? (
            <span className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">{icon}</span>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-[28px] leading-[36px] font-bold tracking-tight tabular-nums text-[#26292B] dark:text-[#F1F5F9] sm:text-[32px]">
            {value}
          </p>
          {badge ? (
            <div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${BADGE_CLASSES[tone]}`}
              >
                {badge}
              </span>
            </div>
          ) : null}
          {subtitle ? (
            <p className="border-t border-[rgba(0,53,87,0.08)] pt-2.5 text-xs tabular-nums text-[#58595B] dark:border-[rgba(255,255,255,0.08)] dark:text-[#94A3B8]">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
