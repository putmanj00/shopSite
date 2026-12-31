/**
 * Mobile bottom nav third slot (Booth vs Saved) and shared upcoming-event filter
 * (lib/events.ts).
 * Run: npm run test:mobile-bottom-nav
 */
import assert from 'node:assert/strict';
import {
  getMobileBottomNavThirdSlot,
  getUpcomingEvents,
  hasUpcomingEvents,
  type WildenflowerEvent,
} from '../lib/events';

const sampleEvents: WildenflowerEvent[] = [
  {
    id: '1',
    name: 'Spring Market',
    date: '2026-05-02',
    venue: 'Covington, KY',
    url: null,
  },
  {
    id: '2',
    name: 'Summer Flea',
    date: '2026-07-04',
    venue: 'Cincinnati, OH',
    url: null,
  },
];

// 1. Before an event date -> upcoming events exist -> Booth slot.
const beforeMarket = new Date('2026-04-15T12:00:00');
assert.equal(getUpcomingEvents(sampleEvents, beforeMarket).length, 2);
assert.equal(hasUpcomingEvents(sampleEvents, beforeMarket), true);
assert.deepEqual(getMobileBottomNavThirdSlot(sampleEvents, beforeMarket), {
  kind: 'booth',
  href: '/booth',
  label: 'Booth',
});

// 2. On the day of the last event -> still upcoming -> Booth slot.
const dayOfLastMarket = new Date('2026-07-04T18:00:00');
assert.equal(getUpcomingEvents(sampleEvents, dayOfLastMarket).length, 1);
assert.equal(getMobileBottomNavThirdSlot(sampleEvents, dayOfLastMarket).kind, 'booth');

// 3. After all events -> no upcoming events -> Saved (/wishlist) slot.
const afterAllMarkets = new Date('2026-12-30T12:00:00');
assert.equal(getUpcomingEvents(sampleEvents, afterAllMarkets).length, 0);
assert.equal(hasUpcomingEvents(sampleEvents, afterAllMarkets), false);
assert.deepEqual(getMobileBottomNavThirdSlot(sampleEvents, afterAllMarkets), {
  kind: 'saved',
  href: '/wishlist',
  label: 'Saved',
});

// 4. Empty event list -> Saved (/wishlist) slot.
assert.deepEqual(getMobileBottomNavThirdSlot([], beforeMarket), {
  kind: 'saved',
  href: '/wishlist',
  label: 'Saved',
});

// 5. Real data/events.json check on Dec 30, 2026 (all current events are May-July 2026).
assert.equal(getMobileBottomNavThirdSlot(undefined, afterAllMarkets).href, '/wishlist');
assert.equal(getMobileBottomNavThirdSlot(undefined, beforeMarket).href, '/booth');

console.log('mobile-bottom-nav: all assertions passed');
