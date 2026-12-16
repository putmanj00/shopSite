'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

interface PriceFilterProps {
  minPrice?: string;
  maxPrice?: string;
  onPriceChange: (min: string, max: string) => void;
}

const INPUT =
  'w-full min-h-11 px-3 py-2 border border-gold/30 rounded-lg text-sm focus:ring-2 focus:ring-terracotta focus:border-transparent';

/** Min/max price section for the grouped filter panel. */
export default function PriceFilter({ minPrice = '', maxPrice = '', onPriceChange }: PriceFilterProps) {
  const [min, setMin] = useState(minPrice);
  const [max, setMax] = useState(maxPrice);

  return (
    <fieldset className="space-y-3 py-4">
      <legend className="float-left mb-3 w-full text-sm font-semibold text-earth">Price</legend>
      <div className="clear-both flex items-center gap-2">
        <input
          type="number"
          min="0"
          placeholder="Min"
          aria-label="Minimum price"
          value={min}
          onChange={(e) => setMin(e.target.value)}
          className={INPUT}
        />
        <span className="text-earth" aria-hidden="true">
          -
        </span>
        <input
          type="number"
          min="0"
          placeholder="Max"
          aria-label="Maximum price"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          className={INPUT}
        />
      </div>
      <Button onClick={() => onPriceChange(min, max)} variant="primary" size="sm" fullWidth>
        Apply Price
      </Button>
    </fieldset>
  );
}
