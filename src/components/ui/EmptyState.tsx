import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className = '',
}: EmptyStateProps): React.JSX.Element {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[rgba(0,53,87,0.18)] bg-[#FFFFFF] px-6 py-10 text-center dark:border-[rgba(255,255,255,0.12)] dark:bg-[#121826] ${className}`}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] text-[#003557] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#38BDF8]">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="text-sm font-semibold text-[#26292B] dark:text-[#F1F5F9]">
        {title}
      </h3>
      {description ? (
        <p className="mt-1 max-w-md text-xs text-[#58595B] dark:text-[#94A3B8]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
