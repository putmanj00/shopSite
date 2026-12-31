import eventsData from '../data/events.json';

export interface WildenflowerEvent {
  id: string;
  name: string;
  date: string; // ISO "YYYY-MM-DD"
  venue: string;
  url: string | null;
}

export interface BottomNavThirdSlot {
  kind: 'booth' | 'saved';
  href: '/booth' | '/wishlist';
  label: 'Booth' | 'Saved';
}

/** Return upcoming events (today or later), sorted soonest first. */
export function getUpcomingEvents(
  events: readonly WildenflowerEvent[] = eventsData as WildenflowerEvent[],
  now: Date = new Date()
): WildenflowerEvent[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return events
    .filter((event) => new Date(`${event.date}T00:00:00`) >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** True when at least one market/event date is today or in the future. */
export function hasUpcomingEvents(
  events: readonly WildenflowerEvent[] = eventsData as WildenflowerEvent[],
  now: Date = new Date()
): boolean {
  return getUpcomingEvents(events, now).length > 0;
}

/**
 * Third slot of the mobile bottom nav: show "Booth" (/booth) only when there
 * are upcoming market dates; otherwise show "Saved" (/wishlist).
 */
export function getMobileBottomNavThirdSlot(
  events: readonly WildenflowerEvent[] = eventsData as WildenflowerEvent[],
  now: Date = new Date()
): BottomNavThirdSlot {
  if (hasUpcomingEvents(events, now)) {
    return { kind: 'booth', href: '/booth', label: 'Booth' };
  }
  return { kind: 'saved', href: '/wishlist', label: 'Saved' };
}
