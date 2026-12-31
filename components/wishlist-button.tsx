'use client';

import { useState, useEffect } from 'react';
import { useWishlistStore } from '@/lib/wishlist-store';
import type { ShopifyProduct } from '@/types/shopify';

interface WishlistButtonProps {
    product: ShopifyProduct;
    className?: string;
}

/**
 * Favorite (heart) toggle. The heart filling with terracotta is the only state
 * change: no box, border or ring on tap or hover. Keyboard focus uses the global
 * :focus-visible outline, which follows this button's round shape.
 */
export default function WishlistButton({ product, className = '' }: WishlistButtonProps) {
    const { addItem, removeItem, isInWishlist } = useWishlistStore();
    const [isMounted, setIsMounted] = useState(false);

    // Saved state lives in localStorage, so render "not saved" until hydrated.
    useEffect(() => {
        const timer = setTimeout(() => setIsMounted(true), 0);
        return () => clearTimeout(timer);
    }, []);

    const inWishlist = isMounted && isInWishlist(product.id);
    const label = inWishlist
        ? `Remove ${product.title} from wishlist`
        : `Save ${product.title}`;

    const toggleWishlist = (e: React.MouseEvent) => {
        e.preventDefault(); // Prevent linking if inside a Link component
        e.stopPropagation();

        if (inWishlist) {
            removeItem(product.id);
        } else {
            addItem(product);
        }
    };

    return (
        <button
            type="button"
            onClick={toggleWishlist}
            className={`z-10 inline-flex h-11 w-11 items-center justify-center rounded-full text-earth ${className}`}
            aria-label={label}
            title={label}
        >
            <svg
                className={`h-5 w-5 transition-colors duration-200 ${inWishlist ? 'fill-terracotta' : 'fill-transparent'}`}
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
            >
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                />
            </svg>
        </button>
    );
}
