'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { Button } from '@/components/ui/button';

// App-wide error state, in the journal's register (parchment, ink, catalog
// label) rather than a generic red alert. Offers a retry and a way back to
// browsing so an error is never a dead end.
export default function ErrorBoundary({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        Sentry.captureException(error);
    }, [error]);

    return (
        <div className="flex flex-col items-center justify-center min-h-[50vh] px-4 py-16 text-center bg-parchment">
            <span className="catalog-label text-gold-ink mb-4">Field note</span>
            <h1 className="text-3xl font-heading text-ink-brown mb-3">This page didn&apos;t load</h1>
            <p className="text-earth mb-8 max-w-md leading-relaxed">
                Something interrupted it on our end. Try again, or keep browsing the shop.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
                <Button onClick={reset} variant="primary">
                    Try again
                </Button>
                <Button href="/collections/all" variant="outline">
                    Back to the shop
                </Button>
            </div>
        </div>
    );
}
