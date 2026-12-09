// Mirrors ProductCard: a 4:5 photo plate on the page (no card box), then
// entry text. Tones are parchment-deep on parchment, never zinc/black.
export default function ProductCardSkeleton() {
  return (
    <div className="flex flex-col" aria-hidden="true">
      <div className="aspect-[4/5] animate-pulse rounded-md bg-parchment-deep motion-reduce:animate-none" />
      <div className="flex flex-col gap-2 px-1 pt-3">
        <div className="h-6 w-3/4 animate-pulse rounded bg-parchment-deep motion-reduce:animate-none" />
        <div className="h-6 w-1/4 animate-pulse rounded bg-parchment-deep motion-reduce:animate-none" />
      </div>
    </div>
  );
}
