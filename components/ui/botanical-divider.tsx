'use client';

import React from 'react';
import Image from 'next/image';

interface BotanicalDividerProps {
    variant?:
        | 'fern-mushroom'
        | 'wildflower'
        | 'wildflower-meadow'
        | 'wildflower-sprigs'
        | 'wildflower-garden'
        | 'vine-trail'
        | 'mushroom-cluster'
        | 'fern-spiral';
    className?: string;
    /** Height of the strip; default h-32. */
    heightClassName?: string;
    /** How the art fits the strip; default object-contain. */
    imageClassName?: string;
}

// width = the file's real pixel width. The strip is never drawn wider than
// that, so the art is never blown up past its pixels (it went soft at 1440px
// when the 868px wildflower file was stretched edge to edge). A bigger export
// of the art can raise its cap. Checked by e2e/assets.spec.ts (no upscaled images).
const DIVIDER_ASSETS = {
    'fern-mushroom': { src: '/assets/images/dividers/divider-fern-mushroom.png', width: 1170 },
    'wildflower': { src: '/assets/images/dividers/divider-wildflower.png', width: 868 },
    // Dec 29 redraws (Flux 2 Pro batch 3, images 4 / 1 / 2), backgrounds removed.
    'wildflower-meadow': { src: '/assets/images/dividers/divider-wildflower-meadow.png', width: 2400 },
    'wildflower-sprigs': { src: '/assets/images/dividers/divider-wildflower-sprigs.png', width: 2400 },
    'wildflower-garden': { src: '/assets/images/dividers/divider-wildflower-garden.png', width: 2400 },
    'vine-trail': { src: '/assets/images/dividers/divider-vine-trail.png', width: 1170 },
    'mushroom-cluster': { src: '/assets/images/dividers/divider-mushroom-cluster.png', width: 1170 },
    'fern-spiral': { src: '/assets/images/dividers/divider-fern-spiral.png', width: 1170 },
};

export function BotanicalDivider({
    variant = 'fern-mushroom',
    className = '',
    heightClassName = 'h-32',
    imageClassName = 'object-contain',
}: BotanicalDividerProps) {
    const asset = DIVIDER_ASSETS[variant];
    return (
        <div
            aria-hidden="true"
            className={`w-full ${heightClassName} my-6 flex items-center justify-center mx-auto relative overflow-hidden ${className}`}
            style={{ maxWidth: asset.width }}
        >
            {/* Decorative: empty alt so screen readers skip it. */}
            <Image
                src={asset.src}
                alt=""
                fill
                sizes={`(max-width: ${asset.width}px) 100vw, ${asset.width}px`}
                className={imageClassName}
            />
        </div>
    );
}
