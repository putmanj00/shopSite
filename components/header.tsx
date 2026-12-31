'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useCartStore } from '@/lib/cart-store';
import { useAuthStore } from '@/lib/auth-store';
import { useWishlistStore } from '@/lib/wishlist-store';
import { useState, useEffect, useRef } from 'react';
import MobileDrawer from '@/components/mobile-drawer';
import type { NavItem } from '@/lib/shopify-helpers';

export default function Header({ navItems }: { navItems: NavItem[] }) {
  const { cart, openCart } = useCartStore();
  const { isAuthenticated, checkAuth } = useAuthStore();
  const { items: wishlistItems } = useWishlistStore();
  const [isMounted, setIsMounted] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const shopButtonRef = useRef<HTMLButtonElement>(null);
  // Shop menu = WAI-ARIA APG "disclosure navigation menu": a button that
  // shows/hides a list of links. Mouse hover opens it; leaving closes it after
  // a short grace period so the pointer can travel from "Shop" into the list.
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedByHover = useRef(false);
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const openByHover = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return; // touch/pen: tap toggles instead
    cancelClose();
    if (!shopOpen) openedByHover.current = true;
    setShopOpen(true);
  };
  const closeSoon = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    cancelClose();
    closeTimer.current = setTimeout(() => setShopOpen(false), 250);
  };
  useEffect(() => cancelClose, []);

  // Handle client-side hydration for Zustand stores
  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  // Close Shop dropdown on Escape key or outside click
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Return focus to "Shop" if it was inside the menu (APG disclosure).
      if (dropdownRef.current?.contains(document.activeElement)) shopButtonRef.current?.focus();
      setShopOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShopOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Check auth status on mount
  useEffect(() => {
    if (isMounted) {
      checkAuth();
    }
  }, [isMounted, checkAuth]);
  const itemCount = cart?.totalQuantity || 0;

  // Hide-on-scroll-down: CSS does this with a scroll-state container query (globals.css,
  // .site-header). This fallback only runs where that query is unsupported
  // (Firefox/Safari as of 2026-12) and toggles the same visual state with a class.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (CSS.supports('container-type', 'scroll-state')) return;
    const bar = headerRef.current;
    if (!bar) return;
    let lastY = window.scrollY;
    const onScroll = () => {
      // Clamp so rubber-band overscroll doesn't flip the direction.
      const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
      if (y === lastY) return;
      bar.classList.toggle('is-hidden', y > lastY && y > bar.offsetHeight);
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header ref={headerRef} className="site-header sticky top-0 z-30 bg-forest border-b border-gold">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-2 shrink-0">
            <MobileDrawer navItems={navItems} />
            {/* Logo */}
            <Link href="/" className="flex items-center gap-1.5 sm:gap-2" aria-label="Wildenflower home">
              {/* Mushroom mark + wordmark, one colour (cream on the forest header). */}
              <Image
                src="/assets/images/logo/wildenflower-mushroom.svg"
                alt=""
                width={38}
                height={44}
                className="h-9 sm:h-11 w-auto"
                loading="eager"
                unoptimized
              />
              <span className="hidden min-[360px]:inline font-heading text-parchment text-lg sm:text-2xl leading-none">
                Wildenflower
              </span>
            </Link>
          </div>

          {/* Desktop Primary Links — sibling landmark, never nested in another <nav> */}
          <nav
            className="hidden lg:flex items-center gap-8"
            aria-label="Primary navigation"
          >
            {/* Home */}
            <Link
              href="/"
              className="text-parchment hover:text-gold font-medium transition-colors duration-200"
            >
              Home
            </Link>

            {/* Shop dropdown */}
            <div
              ref={dropdownRef}
              className="relative"
              onPointerEnter={openByHover}
              onPointerLeave={closeSoon}
              onBlur={(e) => {
                // Tabbing out of the menu closes it.
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setShopOpen(false);
              }}
            >
              <button
                ref={shopButtonRef}
                type="button"
                onClick={() => {
                  // A click right after hover-open keeps it open (it would
                  // otherwise snap shut under the pointer); else it toggles.
                  if (openedByHover.current) {
                    openedByHover.current = false;
                    setShopOpen(true);
                  } else {
                    setShopOpen((prev) => !prev);
                  }
                }}
                aria-expanded={shopOpen}
                aria-controls="shop-dropdown"
                className="text-parchment hover:text-gold font-medium transition-colors duration-200 flex items-center gap-1"
              >
                Shop
                <svg
                  className={`w-4 h-4 transition-transform duration-200 ${shopOpen ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {shopOpen && (
                // pt-2 (not mt-*): the space between "Shop" and the list is
                // part of the hover area, so crossing it does not close it.
                <div id="shop-dropdown" className="absolute top-full left-0 pt-2 z-50">
                  <ul
                    aria-label="Shop categories"
                    className="bg-forest border border-gold/30 rounded-lg shadow-lg py-2 min-w-[10rem]"
                  >
                    {navItems.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="block px-4 py-2 text-parchment hover:text-gold hover:bg-white/5 focus-visible:text-gold transition-colors font-medium"
                          onClick={() => setShopOpen(false)}
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* About */}
            <Link
              href="/about"
              className="text-parchment hover:text-gold font-medium transition-colors duration-200"
            >
              About
            </Link>
          </nav>

          {/* Utility navigation — visible at all widths, sibling to Primary navigation */}
          <nav className="flex items-center gap-1 sm:gap-4 shrink-0" aria-label="Main navigation">
            {/* Shop all — visible in the header on every page, at every width (fix 8) */}
            <Link
              href="/collections/all"
              className="min-h-11 px-2 flex items-center text-sm sm:text-base font-medium text-parchment hover:text-gold whitespace-nowrap transition-colors"
            >
              Shop all
            </Link>

            {/* Search — visible at all widths; opens the catalog with the search box focused */}
            <Link
              href="/collections/all?focus=search"
              className="min-w-11 min-h-11 p-2 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Search"
            >
              <svg
                className="w-6 h-6 text-parchment"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                />
              </svg>
            </Link>

            {/* Wishlist Link */}
            <Link
              href="/wishlist"
              className="relative hidden sm:flex min-w-11 min-h-11 p-2 items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Wishlist"
            >
              <svg
                className="w-6 h-6 text-parchment"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                />
              </svg>
              {isMounted && wishlistItems.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {wishlistItems.length}
                </span>
              )}
            </Link>

            {/* Account Link */}
            {isMounted && isAuthenticated ? (
              <Link
                href="/account"
                className="hidden sm:flex min-w-11 min-h-11 p-2 items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
                aria-label="Account"
              >
                <svg
                  className="w-6 h-6 text-parchment"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden sm:flex min-h-11 px-3 items-center text-sm font-medium text-parchment hover:text-gold transition-colors"
              >
                Sign In
              </Link>
            )}

            {/* Cart Icon */}
            <button
              onClick={openCart}
              className="relative min-w-11 min-h-11 p-2 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Open cart"
            >
              <svg
                className="w-6 h-6 text-parchment"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                />
              </svg>

              {/* Item Count Badge */}
              {itemCount > 0 && (
                <span data-testid="cart-count" className="absolute -top-1 -right-1 w-5 h-5 bg-primary-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {itemCount > 9 ? '9+' : itemCount}
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
}
