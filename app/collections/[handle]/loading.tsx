import ProductCardSkeleton from '@/components/product-card-skeleton';

// Route-level loading state for a collection. Without it, navigation fell
// back to app/loading.tsx (homepage shape, near-black hero). Mirrors the
// collection header + grid (Modern Web Guidance: skeleton).
export default function CollectionLoading() {
  return (
    <div className="bg-parchment">
      <p role="status" className="sr-only">
        Loading the collection…
      </p>
      <div inert aria-hidden="true">
        <section className="pt-12 pb-8 lg:pt-16 lg:pb-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center gap-4">
            <div className="h-4 w-20 rounded bg-parchment-deep" />
            <div className="h-10 w-64 animate-pulse rounded bg-parchment-deep motion-reduce:animate-none" />
          </div>
        </section>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
