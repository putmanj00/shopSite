import Link from 'next/link';

interface CollectionBreadcrumbsProps {
  collectionTitle: string;
  collectionHandle: string;
  /** Replaces the default Home › Shop all › collection trail (e.g. the sold pages). */
  crumbs?: { name: string; href: string }[];
}

/**
 * Breadcrumb navigation for collection pages
 * Provides hierarchical navigation context for accessibility and SEO
 */
export default function CollectionBreadcrumbs({
  collectionTitle,
  collectionHandle,
  crumbs: customCrumbs,
}: CollectionBreadcrumbsProps) {
  const crumbs = customCrumbs ?? [
    { name: 'Home', href: '/' },
    // Shop all is itself the top of the shop, so it has no parent crumb.
    ...(collectionHandle === 'all' ? [] : [{ name: 'Shop all', href: '/collections/all' }]),
    { name: collectionTitle, href: `/collections/${collectionHandle}` },
  ];

  return (
    <nav aria-label="Breadcrumb" className="mb-6 text-sm">
      <ol
        className="flex flex-wrap items-center gap-2"
        itemScope
        itemType="https://schema.org/BreadcrumbList"
      >
        {crumbs.map((crumb, index) => {
          const isCurrent = index === crumbs.length - 1;
          return (
            <li
              key={crumb.href}
              className="flex items-center gap-2"
              itemProp="itemListElement"
              itemScope
              itemType="https://schema.org/ListItem"
              aria-current={isCurrent ? 'page' : undefined}
            >
              {index > 0 && (
                <svg
                  className="w-4 h-4 text-neutral-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              )}
              {isCurrent ? (
                <>
                  <span className="text-ink-brown font-medium" itemProp="name">
                    {crumb.name}
                  </span>
                  <link itemProp="item" href={crumb.href} />
                </>
              ) : (
                <Link
                  href={crumb.href}
                  className="inline-flex min-h-11 items-center text-earth underline hover:text-primary-700"
                  itemProp="item"
                >
                  <span itemProp="name">{crumb.name}</span>
                </Link>
              )}
              <meta itemProp="position" content={String(index + 1)} />
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
