import { useEffect, useMemo, useRef, useState } from 'react';

export interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
}

interface SearchablePopoverProps {
  open: boolean;
  onClose: () => void;
  options: DropdownOption[];
  value: string;
  onSelect: (value: string) => void;
  searchPlaceholder: string;
  customOptionLabel?: string;
  customInputPlaceholder?: string;
  isCustomValue?: boolean;
  onCustomCommit?: (customValue: string) => void;
  emptyHint?: string;
  confirmLabel?: string;
}

export function SearchablePopover({
  open,
  onClose,
  options,
  value,
  onSelect,
  searchPlaceholder,
  customOptionLabel,
  customInputPlaceholder,
  isCustomValue,
  onCustomCommit,
  emptyHint = 'No matches found',
  confirmLabel = 'Apply',
}: SearchablePopoverProps) {
  const [query, setQuery] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCustomOpen(Boolean(isCustomValue));
      setCustomDraft(isCustomValue ? value : '');
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, isCustomValue, value]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel?.toLowerCase().includes(q) ?? false) ||
        opt.value.toLowerCase().includes(q),
    );
  }, [options, query]);

  if (!open) return null;

  return (
    <div className="popover-panel" onClick={(e) => e.stopPropagation()}>
      <div className="popover-search-wrap">
        <span className="popover-search-icon" aria-hidden="true">
          ⌕
        </span>
        <input
          ref={searchRef}
          type="text"
          className="popover-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
        />
        {query && (
          <button
            type="button"
            className="popover-clear"
            onClick={() => setQuery('')}
            aria-label="清空搜索"
          >
            ✕
          </button>
        )}
      </div>

      <div className="popover-list" role="listbox">
        {filtered.length === 0 ? (
          <div className="popover-empty">{emptyHint}</div>
        ) : (
          filtered.map((opt) => {
            const active = !isCustomValue && opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                className={`popover-item${active ? ' active' : ''}`}
                onClick={() => {
                  onSelect(opt.value);
                  onClose();
                }}
              >
                <div className="popover-item-main">
                  <span className="popover-item-label">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="popover-item-sub">{opt.sublabel}</span>
                  )}
                </div>
                <div className="popover-item-right">
                  {opt.badge && <span className="popover-badge">{opt.badge}</span>}
                  {active && <span className="popover-check">✓</span>}
                </div>
              </button>
            );
          })
        )}
      </div>

      {customOptionLabel && onCustomCommit && (
        <div className="popover-footer">
          {!customOpen ? (
            <button
              type="button"
              className="popover-custom-trigger"
              onClick={() => setCustomOpen(true)}
            >
              <span>+ {customOptionLabel}</span>
            </button>
          ) : (
            <div className="popover-custom-form">
              <input
                type="text"
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customDraft.trim()) {
                    onCustomCommit(customDraft.trim());
                    onClose();
                  }
                }}
                placeholder={customInputPlaceholder}
                autoFocus
              />
              <button
                type="button"
                className="popover-custom-ok"
                onClick={() => {
                  if (!customDraft.trim()) return;
                  onCustomCommit(customDraft.trim());
                  onClose();
                }}
              >
                {confirmLabel}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
