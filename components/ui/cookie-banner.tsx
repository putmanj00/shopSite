'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export function CookieBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('wildenflower_cookie_consent');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!consent) setShow(true);
  }, []);

  const handleConsent = (choice: 'accepted' | 'rejected') => {
    localStorage.setItem('wildenflower_cookie_consent', choice);
    setShow(false);
  };

  if (!show) return null;

  const choiceButtonClass =
    'min-h-11 min-w-28 px-5 py-2 text-sm font-semibold border-2 border-forest bg-cream text-forest rounded-lg hover:bg-forest hover:text-cream transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2';

  return (
    <section
      aria-label="Cookie consent"
      className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-parchment border-t border-gold/60 text-earth shadow-lg"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-sm">
          We use cookies to improve your experience. See our{' '}
          <Link href="/legal/privacy-policy" className="underline font-semibold hover:text-primary-700">
            Privacy Policy
          </Link>{' '}
          for details.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleConsent('rejected')}
            className={choiceButtonClass}
          >
            Refuse
          </button>
          <button
            type="button"
            onClick={() => handleConsent('accepted')}
            className={choiceButtonClass}
          >
            Accept
          </button>
        </div>
      </div>
    </section>
  );
}
