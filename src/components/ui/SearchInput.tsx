import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

export interface SearchInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  enableShortcut?: boolean;
  shortcutHint?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Buscar…',
  ariaLabel = 'Buscar',
  id,
  enableShortcut = false,
  shortcutHint = 'Ctrl+K',
  className = '',
  inputClassName = '',
  disabled = false,
}: SearchInputProps): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!enableShortcut) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableShortcut]);

  const hasValue = value.length > 0;
  const showShortcutBadge = enableShortcut && !hasValue;

  return (
    <div className={`relative w-full md:min-w-[220px] ${className}`}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#58595B] dark:text-[#94A3B8]"
      />
      <input
        id={id}
        ref={inputRef}
        type="search"
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`h-10 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] pl-9 text-sm text-[#26292B] placeholder:text-[#58595B]/75 focus-visible:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/70 dark:focus-visible:bg-[#192234] dark:focus-visible:ring-[#1E7A9E] ${
          hasValue ? 'pr-9' : showShortcutBadge ? 'pr-16' : 'pr-3'
        } ${inputClassName}`}
      />
      {hasValue ? (
        <button
          type="button"
          onClick={() => {
            onChange('');
            inputRef.current?.focus();
          }}
          aria-label="Limpiar búsqueda"
          className="absolute top-1/2 right-2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#003557] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:text-[#94A3B8] dark:hover:bg-[#121826] dark:hover:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : showShortcutBadge ? (
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#58595B] sm:inline-flex dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0B0F19] dark:text-[#94A3B8]"
        >
          {shortcutHint}
        </kbd>
      ) : null}
    </div>
  );
}
