'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import FilterAccordionSection from '@/components/filter-accordion-section';
import PriceFilter from '@/components/price-filter';
import { groupApparelSizes } from '@/lib/filter-ui';
import type { CategoryFilterConfig, FilterSection } from '@/lib/category-filters';

interface CategoryFilterPanelProps {
  config: CategoryFilterConfig;
  selectedFilters: Record<string, string[]>;
  onFilterChange: (filterId: string, values: string[]) => void;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
  minPrice?: string;
  maxPrice?: string;
  onPriceChange: (min: string, max: string) => void;
}

/**
 * Category-specific filter panel with collapsible sections.
 * Apparel size sections render as compact grouped grids (Adult / Youth / Infant & Toddler);
 * all other sections render as clean vertical checkbox lists.
 */
export default function CategoryFilterPanel({
  config,
  selectedFilters,
  onFilterChange,
  onClearFilters,
  hasActiveFilters,
  minPrice,
  maxPrice,
  onPriceChange,
}: CategoryFilterPanelProps) {
  // Start all filter sections collapsed so every category heading stays visible
  // above the fold; active selections remain visible via count badges.
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  const toggleSection = useCallback((sectionId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }, []);

  const handleCheckboxChange = useCallback(
    (filterId: string, value: string, checked: boolean) => {
      const currentValues = selectedFilters[filterId] || [];
      const newValues = checked
        ? [...currentValues, value]
        : currentValues.filter((v) => v !== value);
      onFilterChange(filterId, newValues);
    },
    [selectedFilters, onFilterChange]
  );

  const renderFilterSection = (filter: FilterSection) => {
    const isExpanded = Boolean(expandedSections[filter.id]);
    const selectedValues = selectedFilters[filter.id] || [];
    const sizeGroups =
      filter.id === 'size' && filter.options ? groupApparelSizes(filter.options) : null;

    return (
      <FilterAccordionSection
        key={filter.id}
        id={`filter-section-${filter.id}`}
        label={filter.label}
        isExpanded={isExpanded}
        onToggle={() => toggleSection(filter.id)}
        selectedCount={selectedValues.length}
      >
        {sizeGroups ? (
          <div className="space-y-3" data-testid="apparel-size-grid">
            {sizeGroups.map((group) => (
              <div key={group.id}>
                <p className="text-[11px] uppercase tracking-[0.14em] font-medium text-ink-brown mb-1.5">
                  {group.label}
                </p>
                <div
                  className={
                    group.columns === 3
                      ? 'grid grid-cols-3 gap-1.5'
                      : 'grid grid-cols-4 gap-1.5'
                  }
                >
                  {group.options.map((option) => {
                    const isChecked = selectedValues.includes(option.value);
                    const inputId = `filter-${filter.id}-${option.value}`;

                    return (
                      <label
                        key={option.value}
                        htmlFor={inputId}
                        title={option.label}
                        className={`relative flex items-center justify-center min-h-9 px-1.5 py-1.5 rounded-lg border text-xs font-medium text-center cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-600 has-[:focus-visible]:ring-offset-2 ${
                          isChecked
                            ? 'bg-primary-600 border-primary-600 text-cream'
                            : 'bg-parchment/60 border-gold/30 text-earth hover:bg-parchment hover:border-ink-brown/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          id={inputId}
                          checked={isChecked}
                          aria-label={option.label}
                          onChange={(e) =>
                            handleCheckboxChange(filter.id, option.value, e.target.checked)
                          }
                          className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
                        />
                        <span aria-hidden="true" className="pointer-events-none">
                          {option.shortLabel}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          filter.options && (
            <div className="space-y-1.5">
              {filter.options.map((option) => {
                const isChecked = selectedValues.includes(option.value);
                const inputId = `filter-${filter.id}-${option.value}`;

                return (
                  <label
                    key={option.value}
                    htmlFor={inputId}
                    className={`flex items-center gap-3 cursor-pointer p-2 rounded-lg transition-colors ${
                      isChecked ? 'bg-primary-50' : 'hover:bg-parchment'
                    }`}
                  >
                    <input
                      type="checkbox"
                      id={inputId}
                      checked={isChecked}
                      onChange={(e) =>
                        handleCheckboxChange(filter.id, option.value, e.target.checked)
                      }
                      className="w-4 h-4 accent-primary-600 border-gold/40 rounded focus:ring-2 focus:ring-primary-600 focus:ring-offset-0"
                    />
                    <span className="text-sm text-earth">{option.label}</span>
                  </label>
                );
              })}
            </div>
          )
        )}
      </FilterAccordionSection>
    );
  };

  return (
    <div className="bg-cream border border-gold/25 rounded-lg p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 pb-3 border-b border-gold/20">
        <h2 className="text-lg text-earth">
          Filter {config.name}
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-sm text-primary-700 hover:text-primary-800 font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Filter Sections */}
      <div className="divide-y divide-gold/20">
        {config.filters.map(renderFilterSection)}
        {config.priceRange && (
          <PriceFilter
            // Remount so Clear all empties the boxes.
            key={`${minPrice}-${maxPrice}`}
            minPrice={minPrice}
            maxPrice={maxPrice}
            onPriceChange={onPriceChange}
          />
        )}
      </div>

      {/* Info Links */}
      {(config.sizeGuideUrl || config.careInfoUrl) && (
        <div className="mt-5 pt-4 border-t border-gold/20 space-y-2">
          {config.sizeGuideUrl && (
            <Link
              href={config.sizeGuideUrl}
              className="flex items-center gap-2 text-sm text-primary-700 hover:text-primary-800 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
              Size Guide
            </Link>
          )}
          {config.careInfoUrl && (
            <Link
              href={config.careInfoUrl}
              className="flex items-center gap-2 text-sm text-primary-700 hover:text-primary-800 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Care Instructions
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
