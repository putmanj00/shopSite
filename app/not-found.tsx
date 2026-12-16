import type { Metadata } from 'next';
import { BotanicalHeader } from '@/components/ui/botanical-header';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center bg-parchment px-4 py-16 text-center lg:py-24">
      <BotanicalHeader variant="small" />
      <h1 className="mt-8 font-heading text-3xl text-ink-brown md:text-4xl lg:text-[2.6rem]">Page not found</h1>
      <p className="mt-4 max-w-md text-earth">
        This page may have moved, or the link may be wrong.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button href="/collections/all" variant="primary">
          Shop all
        </Button>
        <Button href="/" variant="outline">
          Go to the home page
        </Button>
      </div>
    </div>
  );
}
