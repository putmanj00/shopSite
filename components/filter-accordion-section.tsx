'use client';

import type { ReactNode } from 'react';

interface FilterAccordionSectionProps {
  id: string;
  label: string;
  isExpanded: boolean;
  onToggle: () => void;
  selectedCount?: number;
  children: ReactNode;
}

/**
 * Shared collapsible accordion section for CategoryFilterPanel and FilterPanel.
 * Keeps collapsed headings compact and shows active selection counts even when closed.
 */
export default function FilterAccordionSection({
  id,
  label,
  isExpanded,
  onToggle,
  selectedCount = 0,
  children,
}: FilterAccordionSectionProps) {
  return (
    <div className="border-b border-gold/20 last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        className="flex items-center justify-between w-full min-h-11 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded"
        aria-expanded={isExpanded}
        aria-controls={id}
      >
        <span className="text-sm font-semibold text-earth flex items-center gap-2">
          {label}
          {selectedCount > 0 && (
            <span className="bg-primary-100 text-primary-700 text-xs px-2 py-0.5 rounded-full">
              {selectedCount}
            </span>
          )}
        </span>
        <svg
          className={`w-4 h-4 text-ink-brown transition-transform duration-150 ${
            isExpanded ? 'rotate-180' : ''
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isExpanded && (
        <div
          id={id}
          className="pb-4"
          role="group"
          aria-label={`${label} options`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
