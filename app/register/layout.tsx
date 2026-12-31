import type { Metadata } from 'next';

// Client-only page: metadata lives here. Account/utility pages stay out of
// search indexes.
export const metadata: Metadata = {
  title: 'Create an account',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
