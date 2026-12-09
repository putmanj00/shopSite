/**
 * Client fetches that leaving the page can interrupt.
 *
 * When the visitor navigates away, WebKit cancels in-flight requests and
 * rejects them with `TypeError: Load failed` (and reports an "access control
 * checks" error). Logging those as errors is noise: nothing failed, the page
 * is going away. These helpers let a fetch abort itself as unload starts and
 * let catch blocks tell a navigation abort from a real failure.
 */

let controller: AbortController | null = null;
let unloading = false;

function onUnloadStart() {
  unloading = true;
  controller?.abort();
  // A fresh controller for any fetch started after this point (e.g. the
  // navigation was cancelled and the page stays).
  controller = null;
  // beforeunload can be cancelled; don't treat the page as unloading forever.
  setTimeout(() => {
    unloading = false;
  }, 3000);
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', onUnloadStart);
  window.addEventListener('pagehide', onUnloadStart);
  window.addEventListener('pageshow', () => {
    unloading = false;
  });
}

/** Signal that aborts when the page starts to unload. Pass it to fetch(). */
export function unloadSignal(): AbortSignal | undefined {
  if (typeof window === 'undefined') return undefined;
  if (!controller) controller = new AbortController();
  return controller.signal;
}

/**
 * True when `error` comes from leaving the page rather than a real failure:
 * an AbortError, or a network TypeError raised while the page is unloading.
 */
export function isNavigationAbort(error: unknown, pageUnloading = unloading): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  if (name === 'AbortError') return true;
  return pageUnloading && error instanceof TypeError;
}
