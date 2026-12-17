import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Filter, Search, X } from 'lucide-react';

export interface MultiSelectOption<T extends string = string> {
  value: T;
  label: string;
  sublabel?: string;
}

export interface MultiSelectFilterProps<T extends string = string> {
  id?: string;
  label: string;
  ariaLabel?: string;
  options: readonly MultiSelectOption<T>[];
  selected: readonly T[];
  onChange: (nextSelected: T[]) => void;
  icon?: ReactNode;
  searchPlaceholder?: string;
  emptyMessage?: string;
  align?: 'left' | 'right';
  className?: string;
  buttonClassName?: string;
  disabled?: boolean;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function MultiSelectFilter<T extends string = string>({
  id,
  label,
  ariaLabel,
  options,
  selected,
  onChange,
  icon,
  searchPlaceholder = 'Buscar…',
  emptyMessage = 'Sin coincidencias',
  align = 'left',
  className = '',
  buttonClassName = '',
  disabled = false,
}: MultiSelectFilterProps<T>): React.JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const [resolvedAlign, setResolvedAlign] = useState<'left' | 'right'>(align);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showSearch = options.length > 5;
  const selectedSet = useMemo(() => new Set<T>(selected), [selected]);
  const hasSelection = selected.length > 0;

  const filteredOptions = useMemo(() => {
    if (!showSearch) {
      return options;
    }
    const normalizedQuery = normalizeText(query);
    if (!normalizedQuery) {
      return options;
    }
    return options.filter(
      (opt) =>
        normalizeText(opt.label).includes(normalizedQuery) ||
        (opt.sublabel ? normalizeText(opt.sublabel).includes(normalizedQuery) : false),
    );
  }, [options, query, showSearch]);

  useEffect(() => {
    if (!open) {
      return;
    }

    setQuery('');

    if (typeof window !== 'undefined' && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const estimatedWidth = 280;
      if (align === 'left' && rect.left + estimatedWidth > window.innerWidth - 16) {
        setResolvedAlign('right');
      } else if (align === 'right' && rect.right - estimatedWidth < 16) {
        setResolvedAlign('left');
      } else {
        setResolvedAlign(align);
      }
    } else {
      setResolvedAlign(align);
    }

    if (showSearch && typeof requestAnimationFrame === 'function') {
      const raf = requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }

    return undefined;
  }, [open, showSearch, align]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const allVisibleSelected =
    filteredOptions.length > 0 &&
    filteredOptions.every((opt) => selectedSet.has(opt.value));

  const handleToggleOption = (value: T): void => {
    if (selectedSet.has(value)) {
      onChange(selected.filter((item) => item !== value));
      return;
    }

    const nextSet = new Set<T>(selected);
    nextSet.add(value);
    const ordered = options.map((opt) => opt.value).filter((val) => nextSet.has(val));
    onChange(ordered.length > 0 ? ordered : [...nextSet]);
  };

  const handleSelectAllVisible = (): void => {
    const nextSet = new Set<T>(selected);
    for (const opt of filteredOptions) {
      nextSet.add(opt.value);
    }
    const ordered = options.map((opt) => opt.value).filter((val) => nextSet.has(val));
    onChange(ordered);
  };

  const handleClear = (): void => {
    onChange([]);
  };

  const counterText = hasSelection
    ? `${selected.length}/${options.length}`
    : `Todos (${options.length})`;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel ?? `Filtrar por ${label}`}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-10 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-[#1E7A9E] ${
          hasSelection
            ? 'border-[#176180] bg-[#EDF4F8] text-[#003557] dark:border-[#1E7A9E] dark:bg-[#192234] dark:text-[#F1F5F9]'
            : 'border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#26292B] hover:border-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#F1F5F9] dark:hover:border-[#1E7A9E]'
        } ${buttonClassName}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {icon ?? (
            <Filter
              aria-hidden="true"
              className={`h-3.5 w-3.5 shrink-0 ${
                hasSelection
                  ? 'text-[#003557] dark:text-[#1E7A9E]'
                  : 'text-[#58595B] dark:text-[#94A3B8]'
              }`}
            />
          )}
          <span className="truncate">{label}</span>
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums leading-none ${
              hasSelection
                ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                : 'bg-[#EDF4F8] text-[#58595B] dark:bg-[#192234] dark:text-[#94A3B8]'
            }`}
          >
            {counterText}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 shrink-0 text-[#58595B] transition-transform dark:text-[#94A3B8] ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open ? (
        <div
          className={`absolute z-50 mt-1.5 w-max min-w-[240px] max-w-[min(320px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] ${
            resolvedAlign === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {showSearch ? (
            <div className="flex items-center gap-2 border-b border-[rgba(0,53,87,0.12)] px-3 py-2 dark:border-[rgba(255,255,255,0.08)]">
              <Search
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 text-[#58595B] dark:text-[#94A3B8]"
              />
              <input
                ref={searchInputRef}
                type="text"
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={`Buscar en ${label}`}
                className="w-full bg-transparent text-xs text-[#26292B] placeholder:text-[#58595B]/70 focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/70"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda"
                  onClick={() => setQuery('')}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#003557] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 border-b border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 py-1.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]/60">
            <button
              type="button"
              disabled={allVisibleSelected || filteredOptions.length === 0}
              onClick={handleSelectAllVisible}
              className="rounded-[4px] text-[11px] font-semibold text-[#176180] transition-colors hover:text-[#003557] disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#1E7A9E] dark:hover:text-[#F1F5F9]"
            >
              Seleccionar todos
            </button>
            <button
              type="button"
              disabled={!hasSelection}
              onClick={handleClear}
              className="rounded-[4px] text-[11px] font-semibold text-[#58595B] transition-colors hover:text-[#C62828] disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#94A3B8] dark:hover:text-[#FCA5A5]"
            >
              Limpiar
            </button>
          </div>

          <ul
            role="listbox"
            aria-multiselectable="true"
            aria-label={ariaLabel ?? label}
            className="max-h-60 overflow-y-auto overscroll-contain py-1"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-3 text-center text-xs text-[#58595B] dark:text-[#94A3B8]">
                {emptyMessage}
              </li>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selectedSet.has(opt.value);
                return (
                  <li key={opt.value} role="option" aria-selected={isChecked}>
                    <button
                      type="button"
                      onClick={() => handleToggleOption(opt.value)}
                      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors ${
                        isChecked
                          ? 'bg-[#EDF4F8] font-semibold text-[#003557] dark:bg-[#192234] dark:text-[#F1F5F9]'
                          : 'text-[#26292B] hover:bg-[#F6F9FB] dark:text-[#F1F5F9] dark:hover:bg-[#192234]/70'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                          isChecked
                            ? 'border-[#003557] bg-[#003557] text-white dark:border-[#1E7A9E] dark:bg-[#1E7A9E]'
                            : 'border-[rgba(0,53,87,0.3)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.2)] dark:bg-[#0B0F19]'
                        }`}
                      >
                        {isChecked ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{opt.label}</span>
                        {opt.sublabel ? (
                          <span className="block truncate text-[11px] font-normal text-[#58595B] dark:text-[#94A3B8]">
                            {opt.sublabel}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
