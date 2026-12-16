import {
  TEE_BLANK,
  TEE_MEASUREMENTS,
  TEE_TOLERANCE_IN,
  teeSizeFromTags,
} from '@/lib/shirt-measurements';

/** Measurements for an adult tee PDP; renders nothing for other products. */
export default function TeeMeasurements({ tags }: { tags: string[] }) {
  const size = teeSizeFromTags(tags);
  if (!size) return null;
  const m = TEE_MEASUREMENTS[size];

  return (
    <section aria-labelledby="tee-measurements-title" className="border-t border-gold/30 pt-5">
      <h2 id="tee-measurements-title" className="text-sm font-semibold text-ink-brown">
        Measurements ({m.label})
      </h2>
      <p className="mt-1 text-sm text-earth">
        Chest {m.chestWidth} in across, laid flat. Length {m.bodyLength} in.
      </p>
      <details className="mt-3 text-sm text-earth">
        <summary className="cursor-pointer font-medium text-ink-brown underline min-h-11 py-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2">
          All tee sizes
        </summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">Tee measurements in inches</caption>
          <thead>
            <tr className="border-b border-gold/30">
              <th scope="col" className="py-1 pr-3 font-semibold">Size</th>
              <th scope="col" className="py-1 pr-3 font-semibold">Chest (laid flat)</th>
              <th scope="col" className="py-1 font-semibold">Length</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(TEE_MEASUREMENTS).map(([key, row]) => (
              <tr key={key} className={key === size ? 'font-semibold text-ink-brown' : ''}>
                <th scope="row" className={`py-1 pr-3 ${key === size ? 'font-semibold' : 'font-normal'}`}>{row.label}</th>
                <td className="py-1 pr-3">{row.chestWidth} in</td>
                <td className="py-1">{row.bodyLength} in</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs">
          Inches, ±{TEE_TOLERANCE_IN} in. Shirt: {TEE_BLANK}.
        </p>
      </details>
    </section>
  );
}
