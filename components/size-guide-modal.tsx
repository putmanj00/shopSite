'use client';

import { useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  selectSizeGuide,
  type GarmentMeasurementRow,
  type MeasureStep,
  type RingSizeRow,
  type SizeGuideSelection,
} from '@/lib/size-guides';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  guide?: SizeGuideSelection | null;
  productType?: string;
  tags?: string[];
  title?: string;
}

/**
 * Garment- and age-specific size guide modal.
 * WCAG 2.1 AA compliant with focus trap and keyboard navigation.
 */
export default function SizeGuideModal({
  isOpen,
  onClose,
  guide: providedGuide,
  productType,
  tags,
  title,
}: SizeGuideModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<Element | null>(null);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    },
    [onClose]
  );

  const handleTabKey = useCallback((event: KeyboardEvent) => {
    if (event.key !== 'Tab' || !modalRef.current) return;

    const focusableElements = modalRef.current.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    if (event.shiftKey) {
      if (document.activeElement === firstElement) {
        lastElement?.focus();
        event.preventDefault();
      }
    } else {
      if (document.activeElement === lastElement) {
        firstElement?.focus();
        event.preventDefault();
      }
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement;
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('keydown', handleTabKey);

      setTimeout(() => {
        const closeButton = modalRef.current?.querySelector('button');
        closeButton?.focus();
      }, 0);
    } else {
      document.body.style.overflow = '';
      if (previousActiveElement.current instanceof HTMLElement) {
        previousActiveElement.current.focus();
      }
    }

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keydown', handleTabKey);
    };
  }, [isOpen, handleKeyDown, handleTabKey]);

  if (!isOpen) return null;

  const guide =
    providedGuide !== undefined
      ? providedGuide
      : selectSizeGuide({ tags, productType, title });

  if (!guide) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-forest/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Content */}
      <div
        ref={modalRef}
        className="relative w-full max-w-2xl bg-cream rounded-xl shadow-2xl max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gold/30">
          <h2 id="size-guide-title" className="text-xl font-semibold text-ink-brown">
            {guide.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 rounded-lg hover:bg-parchment transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
            aria-label="Close size guide"
          >
            <svg
              className="w-5 h-5 text-sage"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto max-h-[calc(90vh-80px)] p-6 space-y-6">
          {guide.kind === 'adult-tee' && (
            <div>
              <h3 className="text-lg font-semibold text-ink-brown mb-3">
                Laid-Flat Measurements (Inches)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-parchment">
                      <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
                        Size
                      </th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
                        Chest (laid flat)
                      </th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
                        Body Length
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/20">
                    {Object.entries(guide.measurements).map(([key, row], idx) => {
                      const isCurrent = key === guide.activeSizeKey;
                      return (
                        <tr
                          key={key}
                          className={
                            isCurrent
                              ? 'bg-primary-50 font-semibold text-ink-brown'
                              : idx % 2 === 1
                                ? 'bg-parchment/40'
                                : ''
                          }
                        >
                          <th scope="row" className="px-4 py-3 text-left font-medium text-ink-brown">
                            {row.label}
                          </th>
                          <td className="px-4 py-3 text-earth">{row.chestWidth} in</td>
                          <td className="px-4 py-3 text-earth">{row.bodyLength} in</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-neutral-600">
                Measured laid flat in inches, ±{guide.toleranceIn} in. Shirt: {guide.blank}.
              </p>
            </div>
          )}

          {guide.kind === 'garment-measure' && (
            <GarmentMeasurementTable rows={guide.measurements} />
          )}

          {guide.kind === 'ring' && <RingSizeTable rows={guide.ringSizes} />}

          {guide.kind === 'jewelry' && (
            <div className="space-y-6">
              <RingSizeTable rows={guide.ringSizes} />
              <GarmentMeasurementTable rows={guide.braceletMeasurements} />
            </div>
          )}

          {/* How to Measure */}
          <MeasureStepsBlock steps={guide.measureSteps} fitLine={guide.fitLine} />

          {/* Contact */}
          <p className="text-sm text-earth text-center">
            Need help with measurements?{' '}
            <Link href="/contact" onClick={onClose} className="text-primary-700 underline font-medium">
              Contact us
            </Link>{' '}
            before ordering.
          </p>
        </div>
      </div>
    </div>
  );
}

function GarmentMeasurementTable({
  rows,
}: {
  rows: Record<string, GarmentMeasurementRow>;
}) {
  const entries = Object.entries(rows);
  if (entries.length === 0) return null;

  const hasSleeve = entries.some(([, r]) => r.sleeveLength !== undefined);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-parchment">
            <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
              Size
            </th>
            <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
              Width (in)
            </th>
            <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
              Length (in)
            </th>
            {hasSleeve && (
              <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
                Sleeve (in)
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-gold/20">
          {entries.map(([key, row], idx) => (
            <tr key={key} className={idx % 2 === 1 ? 'bg-parchment/40' : ''}>
              <th scope="row" className="px-4 py-3 text-left font-medium text-ink-brown">
                {row.label}
              </th>
              <td className="px-4 py-3 text-earth">
                {row.chestWidth !== undefined ? `${row.chestWidth} in` : '—'}
              </td>
              <td className="px-4 py-3 text-earth">
                {row.bodyLength !== undefined ? `${row.bodyLength} in` : '—'}
              </td>
              {hasSleeve && (
                <td className="px-4 py-3 text-earth">
                  {row.sleeveLength !== undefined ? `${row.sleeveLength} in` : '—'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RingSizeTable({ rows }: { rows: readonly RingSizeRow[] }) {
  return (
    <div>
      <h3 className="text-lg font-semibold text-ink-brown mb-3">US Ring Sizes</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-parchment">
              <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
                US Size
              </th>
              <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
                Inner Diameter (mm)
              </th>
              <th scope="col" className="px-4 py-3 text-left font-semibold text-ink-brown">
                Circumference (mm)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gold/20">
            {rows.map((row, idx) => (
              <tr key={row.usSize} className={idx % 2 === 1 ? 'bg-parchment/40' : ''}>
                <th scope="row" className="px-4 py-3 text-left font-medium text-ink-brown">
                  {row.usSize}
                </th>
                <td className="px-4 py-3 text-earth">{row.diameterMm}</td>
                <td className="px-4 py-3 text-earth">{row.circumferenceMm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MeasureStepsBlock({
  steps,
  fitLine,
}: {
  steps: MeasureStep[];
  fitLine: string;
}) {
  return (
    <div className="p-4 bg-parchment rounded-lg space-y-3">
      <h3 className="text-sm font-semibold text-ink-brown">What to Measure</h3>
      <ul className="space-y-2 text-sm text-earth">
        {steps.map((step) => (
          <li key={step.label}>
            <strong className="font-semibold text-ink-brown">{step.label}:</strong> {step.detail}
          </li>
        ))}
      </ul>
      <p className="pt-2 border-t border-gold/30 text-sm font-medium text-ink-brown">
        {fitLine}
      </p>
    </div>
  );
}
