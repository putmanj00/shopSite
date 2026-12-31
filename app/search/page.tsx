import { redirect } from 'next/navigation';
import { searchRedirectTarget } from '@/lib/structured-data';

interface SearchPageProps {
  searchParams: Promise<{
    q?: string | string[];
    search?: string | string[];
  }>;
}

/**
 * Redirects /search?q=... to the live storefront search on /collections/all?search=...
 * so SearchAction bookmarks or external links never 404.
 */
export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolved = await searchParams;
  redirect(searchRedirectTarget(resolved));
}
