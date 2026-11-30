import { describe, expect, it } from 'vitest';
import ICAL from 'ical.js';
import sample from '../fixtures/races/example.json';
import { raceSchema, type Race } from '../../src/lib/races';
import { calendarFeed, eventGraph } from '../../src/lib/race-feeds';

const origin = new URL('https://www.goodpaddle.com/');
const at = new Date('2027-03-01T00:00:00Z');
const race = (changes: Partial<Race> = {}) => ({
  id: 'bay',
  data: { ...raceSchema.parse(sample), ...changes },
});
const parse = (changes: Partial<Race> = {}) =>
  new ICAL.Component(ICAL.parse(calendarFeed([race(changes)], origin, at)));
function event(changes: Partial<Race> = {}) {
  const component = parse(changes).getFirstSubcomponent('vevent');
  if (!component) throw new Error('Expected a race in the calendar feed');
  return new ICAL.Event(component);
}

describe('calendar subscription', () => {
  it('refreshes a rescheduled then cancelled race under the same UID', () => {
    const original = event();
    const moved = {
      start: '2027-03-21',
      previousStart: sample.start,
      revision: 1,
    };
    const versions = [
      original,
      event(moved),
      event({ ...moved, status: 'cancelled', revision: 2 }),
    ];
    expect(new Set(versions.map((v) => v.uid)).size).toBe(1);
    expect(versions.map((v) => v.sequence)).toEqual([0, 1, 2]);
    expect(versions.map((v) => v.startDate.toString())).toEqual([
      sample.start,
      moved.start,
      moved.start,
    ]);
    expect(versions[2].component.getFirstPropertyValue('status')).toBe(
      'CANCELLED',
    );
  });
  it('handles timed, date-only and inclusive multi-day schedules', () => {
    expect(event({ startTime: '08:30' }).startDate.toString()).toBe(
      '2027-03-14T15:30:00Z',
    );
    const weekend = event({ end: '2027-03-16', startTime: '19:00' });
    expect(weekend.startDate.isDate).toBe(true);
    expect(weekend.endDate.toString()).toBe('2027-03-17');
    expect(weekend.description).toContain('19:00');
    const postponed = event({
      status: 'postponed',
      start: undefined,
      previousStart: sample.start,
    });
    expect(postponed.summary).toMatch(/Postponed/);
    expect(postponed.startDate.toString()).toBe(sample.start);
    expect(
      parse({ editorialState: 'pending' }).getAllSubcomponents('vevent'),
    ).toHaveLength(1);
  });
  it('keeps Sunday at 08:30 across DST and skips the summer months', () => {
    const cal = parse();
    const weekly = new ICAL.Event(cal.getAllSubcomponents('vevent')[1]);
    const iter = weekly.iterator();
    const dates = Array.from({ length: 40 }, () => iter.next());
    expect(
      dates.every(
        (d) => d.hour === 8 && d.minute === 30 && d.dayOfWeek() === 1,
      ),
    ).toBe(true);
    expect(dates.some((d) => d.month >= 5 && d.month <= 9)).toBe(false);
    expect(
      dates
        .find((d) => d.toString().startsWith('2027-03-07'))
        ?.toJSDate()
        .toISOString(),
    ).toContain('16:30');
    expect(
      dates
        .find((d) => d.toString().startsWith('2027-03-14'))
        ?.toJSDate()
        .toISOString(),
    ).toContain('15:30');
  });
});
describe('race structured data', () => {
  it('emits public events and a recurring schedule with the advertised time and place', () => {
    const graph = eventGraph(
      [
        race({ startTime: '08:30', previousStart: '2027-03-01' }),
        { ...race({ editorialState: 'pending', aliases: [] }), id: 'private' },
      ],
      origin,
    )['@graph'];
    expect(graph).toHaveLength(2);
    expect(graph[0]).toMatchObject({
      '@type': 'Event',
      '@id': new URL('/races/#bay', origin).href,
      startDate: '2027-03-14T08:30:00-07:00',
      eventStatus: 'https://schema.org/EventRescheduled',
      previousStartDate: '2027-03-01',
      location: { name: sample.venue },
    });
    expect(graph[1]).toMatchObject({
      eventSchedule: {
        startTime: '08:30',
        scheduleTimezone: 'America/Los_Angeles',
      },
    });
    expect(
      eventGraph([race({ status: 'cancelled' })], origin)['@graph'][0],
    ).toMatchObject({
      eventStatus: 'https://schema.org/EventCancelled',
      startDate: sample.start,
    });
  });
});
