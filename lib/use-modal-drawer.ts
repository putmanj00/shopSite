'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Modal behavior for fixed-position drawers (Modern Web Guidance:
 * navigation-drawer, non-<dialog> fallback). While `isOpen`: focus moves to
 * `initialFocusRef`, Escape calls `onClose`; on close, focus returns to
 * whatever opened the drawer.
 *
 * simple: hand-rolled modality on fixed divs; upgrade to <dialog>.showModal()
 * if a drawer must sit above other top-layer UI or gains swipe-to-close.
 * Callers that keep the panel mounted while closed must also set `inert`.
 */
export function useModalDrawer(
  isOpen: boolean,
  onClose: () => void,
  initialFocusRef: RefObject<HTMLElement | null>
) {
  // Latest onClose without re-running the effect: callers often pass inline
  // arrows, and re-running would yank focus back to initialFocusRef each render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    // Panels animated in by framer-motion mount this frame; wait one frame.
    const raf = requestAnimationFrame(() =>
      initialFocusRef.current?.focus({ preventScroll: true })
    );
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isOpen, initialFocusRef]);
}
