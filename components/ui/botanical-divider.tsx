'use client';

import React from 'react';
import Image from 'next/image';

interface BotanicalDividerProps {
    variant?: 'fern-mushroom' | 'wildflower' | 'vine-trail' | 'mushroom-cluster' | 'fern-spiral';
    className?: string;
    /** Height of the strip; default h-32. */
    heightClassName?: string;
    /** How the art fits the strip; default object-contain. */
    imageClassName?: string;
}

const DIVIDER_ASSETS = {
    'fern-mushroom': '/assets/images/dividers/divider-fern-mushroom.png',
    'wildflower': '/assets/images/dividers/divider-wildflower.png',
    'vine-trail': '/assets/images/dividers/divider-vine-trail.png',
    'mushroom-cluster': '/assets/images/dividers/divider-mushroom-cluster.png',
    'fern-spiral': '/assets/images/dividers/divider-fern-spiral.png',
};

export function BotanicalDivider({
    variant = 'fern-mushroom',
    className = '',
    heightClassName = 'h-32',
    imageClassName = 'object-contain',
}: BotanicalDividerProps) {
    return (
        <div
            aria-hidden="true"
            className={`w-full ${heightClassName} my-6 flex items-center justify-center mx-auto max-w-[1500px] relative overflow-hidden ${className}`}
        >
            {/* Decorative: empty alt so screen readers skip it. */}
            <Image
                src={DIVIDER_ASSETS[variant]}
                alt=""
                fill
                sizes="(max-width: 1500px) 100vw, 1500px"
                className={imageClassName}
            />
        </div>
    );
}
