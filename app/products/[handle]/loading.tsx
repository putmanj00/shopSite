// Route-level loading state for an entry page. Without it, navigating to a
// product fell back to app/loading.tsx: a homepage-shaped skeleton with a
// near-black hero. Shape matches the PDP (gallery + entry column) so nothing
// jumps when the page arrives (Modern Web Guidance: skeleton).
export default function ProductLoading() {
  return (
    <div className="bg-parchment">
      <p role="status" className="sr-only">
        Loading entry…
      </p>
      <div
        inert
        aria-hidden="true"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12"
      >
        <div className="aspect-square animate-pulse rounded-lg bg-parchment-deep motion-reduce:animate-none" />
        <div className="space-y-5">
          <div className="h-4 w-24 rounded bg-parchment-deep" />
          <div className="h-10 w-4/5 animate-pulse rounded bg-parchment-deep motion-reduce:animate-none" />
          <div className="h-4 w-32 rounded bg-parchment-deep" />
          <div className="h-9 w-28 animate-pulse rounded bg-parchment-deep motion-reduce:animate-none" />
          <div className="h-12 w-full rounded-lg bg-parchment-deep" />
        </div>
      </div>
    </div>
  );
}
