import { useState } from 'react';
import { Check, Copy, ExternalLink, FileText, Paperclip } from 'lucide-react';
import { parseAttachmentRef } from '../../utils/formatters';

export interface AttachmentBadgeProps {
  value: string | null | undefined;
  urlLabel?: string;
  emptyLabel?: string;
  className?: string;
}

export function AttachmentBadge({
  value,
  urlLabel = 'Ver archivo',
  emptyLabel = '—',
  className = '',
}: AttachmentBadgeProps): React.JSX.Element {
  const [copied, setCopied] = useState<boolean>(false);
  const parsed = parseAttachmentRef(value);

  if (parsed.kind === 'empty') {
    return (
      <span className={`text-[#58595B] dark:text-[#94A3B8] ${className}`}>
        {emptyLabel}
      </span>
    );
  }

  if (parsed.kind === 'url') {
    return (
      <a
        href={parsed.raw}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex max-w-full items-center gap-1 font-semibold text-[#176180] underline hover:text-[#003557] dark:text-[#BAE6FD] dark:hover:text-white ${className}`}
      >
        <span className="truncate">{urlLabel}</span>
        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
      </a>
    );
  }

  if (parsed.kind === 'appsheet') {
    const handleCopy = (): void => {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        void navigator.clipboard.writeText(parsed.raw).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        });
      }
    };

    return (
      <span className={`inline-flex max-w-full items-center gap-1.5 ${className}`}>
        <span
          title={parsed.raw}
          className="inline-flex items-center gap-1 rounded-full border border-[rgba(0,53,87,0.16)] bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#003557] dark:border-[#1E7A9E]/35 dark:bg-[#0F273B] dark:text-[#BAE6FD]"
        >
          <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{parsed.label}</span>
        </span>
        <button
          type="button"
          onClick={handleCopy}
          title={`Copiar ruta: ${parsed.raw}`}
          aria-label="Copiar ruta de archivo en AppSheet"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#003557] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
        >
          {copied ? (
            <Check className="h-3 w-3 text-[#499443]" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      </span>
    );
  }

  return (
    <span className={`inline-flex max-w-full items-center gap-1 break-words ${className}`}>
      <FileText className="h-3.5 w-3.5 shrink-0 text-[#58595B] dark:text-[#94A3B8]" aria-hidden="true" />
      <span className="break-words">{parsed.label}</span>
    </span>
  );
}
