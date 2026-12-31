import { Fragment } from 'react';
import Link from 'next/link';
import type { ShopifyProduct } from '@/types/shopify';
import { productBreadcrumbItems } from '@/lib/structured-data';

interface BreadcrumbsProps {
  product: ShopifyProduct;
}

/**
 * Visible product breadcrumbs, aligned 1-to-1 with the single canonical
 * BreadcrumbList JSON-LD emitted by app/products/[handle]/page.tsx.
 */
export default function Breadcrumbs({ product }: BreadcrumbsProps) {
  const items = productBreadcrumbItems(product);

  return (
    <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Breadcrumb">
      {items.map((item, index) => {
        const isCurrent = index === items.length - 1;
        return (
          <Fragment key={item.href}>
            {index > 0 && (
              <span className="text-ink-brown" aria-hidden="true">
                /
              </span>
            )}
            {isCurrent ? (
              <span className="text-ink-brown font-medium line-clamp-1" aria-current="page">
                {item.name}
              </span>
            ) : (
              <Link
                href={item.href}
                className="text-ink-brown hover:text-terracotta transition-colors"
              >
                {item.name}
              </Link>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
