'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import FilterAccordionSection from '@/components/filter-accordion-section';

interface FilterPanelProps {
  productTypes: string[];
  tags: string[];
  selectedType?: string;
  selectedTags: string[];
  minPrice?: string;
  maxPrice?: string;
  onTypeChange: (type: string) => void;
  onTagsChange: (tags: string[]) => void;
  onPriceChange: (min: string, max: string) => void;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
}

export default function FilterPanel({
  productTypes,
  tags,
  selectedType,
  selectedTags,
  minPrice,
  maxPrice,
  onTypeChange,
  onTagsChange,
  onPriceChange,
  onClearFilters,
  hasActiveFilters,
}: FilterPanelProps) {
  const [priceMin, setPriceMin] = useState(minPrice || '');
  const [priceMax, setPriceMax] = useState(maxPrice || '');
  // Start all sections collapsed so every filter heading stays visible above
  // the fold; active selections remain visible via count badges.
  const [expandedSections, setExpandedSections] = useState({
    price: false,
    type: false,
    tags: false,
  });
  const hasPriceFilter = Boolean(minPrice || maxPrice);

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const handlePriceApply = () => {
    onPriceChange(priceMin, priceMax);
  };

  const handleTypeSelect = (type: string) => {
    if (selectedType === type) {
      onTypeChange('');
    } else {
      onTypeChange(type);
    }
  };

  const handleTagToggle = (tag: string) => {
    const newTags = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    onTagsChange(newTags);
  };

  return (
    <div className="bg-cream border border-gold/25 rounded-lg p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 pb-3 border-b border-gold/20">
        <h2 className="text-lg text-earth">Filters</h2>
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
        <FilterAccordionSection
          id="filter-panel-price"
          label="Price Range"
          isExpanded={expandedSections.price}
          onToggle={() => toggleSection('price')}
          selectedCount={hasPriceFilter ? 1 : 0}
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                placeholder="Min"
                aria-label="Minimum price"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                className="w-full min-h-11 px-3 py-2 border border-gold/30 rounded-lg text-sm text-earth focus:ring-2 focus:ring-primary-600 focus:border-transparent"
              />
              <span className="text-earth" aria-hidden="true">
                -
              </span>
              <input
                type="number"
                min="0"
                placeholder="Max"
                aria-label="Maximum price"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                className="w-full min-h-11 px-3 py-2 border border-gold/30 rounded-lg text-sm text-earth focus:ring-2 focus:ring-primary-600 focus:border-transparent"
              />
            </div>
            <Button
              onClick={handlePriceApply}
              variant="primary"
              size="sm"
              fullWidth
              className="font-medium"
            >
              Apply
            </Button>
          </div>
        </FilterAccordionSection>

        {productTypes.length > 0 && (
          <FilterAccordionSection
            id="filter-panel-type"
            label="Product Type"
            isExpanded={expandedSections.type}
            onToggle={() => toggleSection('type')}
            selectedCount={selectedType ? 1 : 0}
          >
            <div className="space-y-1.5">
              {productTypes.map((type) => (
                <label
                  key={type}
                  className={`flex items-center gap-3 cursor-pointer p-2 rounded-lg transition-colors ${
                    selectedType === type ? 'bg-primary-50' : 'hover:bg-parchment'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedType === type}
                    onChange={() => handleTypeSelect(type)}
                    className="w-4 h-4 accent-primary-600 border-gold/40 rounded focus:ring-2 focus:ring-primary-600 focus:ring-offset-0"
                  />
                  <span className="text-sm text-earth capitalize">{type}</span>
                </label>
              ))}
            </div>
          </FilterAccordionSection>
        )}

        {tags.length > 0 && (
          <FilterAccordionSection
            id="filter-panel-tags"
            label="Tags"
            isExpanded={expandedSections.tags}
            onToggle={() => toggleSection('tags')}
            selectedCount={selectedTags.length}
          >
            <div className="space-y-1.5">
              {tags.map((tag) => (
                <label
                  key={tag}
                  className={`flex items-center gap-3 cursor-pointer p-2 rounded-lg transition-colors ${
                    selectedTags.includes(tag) ? 'bg-primary-50' : 'hover:bg-parchment'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedTags.includes(tag)}
                    onChange={() => handleTagToggle(tag)}
                    className="w-4 h-4 accent-primary-600 border-gold/40 rounded focus:ring-2 focus:ring-primary-600 focus:ring-offset-0"
                  />
                  <span className="text-sm text-earth capitalize">{tag}</span>
                </label>
              ))}
            </div>
          </FilterAccordionSection>
        )}
      </div>
    </div>
  );
}
