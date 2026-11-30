import { Temporal } from '@js-temporal/polyfill';
import ICAL from 'ical.js';
import { validateOccurrences, type Occurrence, type Race } from './races';

export const ballard = {
  id: 'ballard-sunday-5k',
  name: 'Ballard Sunday 5K “fake race”',
  venue: 'Ballard Bridge, Seattle, WA',
  zone: 'America/Los_Angeles',
  months: [1, 2, 3, 4, 10, 11, 12],
  time: '08:30',
  description:
    'Park at the 14th Ave boat ramp around 8:00 a.m. to set up and warm up on the water. Start under the Ballard Bridge, paddle to the Fremont Bridge and back for 5 km, then meet for donuts.',
};

export function courseText(division: Race['divisions'][number]) {
  const distances = division.distances.map(
    (v) => `${v.value}${v.minimum ? '+' : ''} ${v.unit}`,
  );
  return [division.name, distances.join(', ')].filter(Boolean).join(' · ');
}

function publicRaces(records: Occurrence[]) {
  validateOccurrences(records);
  return records
    .filter((r) => r.data.editorialState === 'approved')
    .toSorted((a, b) => a.id.localeCompare(b.id));
}
function startDay(race: Race) {
  const day = race.start ?? race.previousStart;
  if (!day) throw new Error(`Missing announced date for ${race.name}`);
  return day;
}
function zonedStart(race: Race) {
  return Temporal.PlainDate.from(startDay(race)).toZonedDateTime({
    timeZone: race.timeZone,
    plainTime: race.startTime,
  });
}
function description(race: Race) {
  return [
    race.changeNote,
    ...race.divisions.map(courseText),
    race.launch,
    `Organizer: ${race.organizer.name}`,
  ]
    .filter(Boolean)
    .join('\n');
}
const anchor = (base: URL, id: string) => new URL(`/races/#${id}`, base).href;

export function eventGraph(records: Occurrence[], base: URL) {
  const events = publicRaces(records).map(({ id, data: r }) => {
    const url = anchor(base, id);
    const status = {
      scheduled: r.previousStart ? 'EventRescheduled' : 'EventScheduled',
      cancelled: 'EventCancelled',
      postponed: 'EventPostponed',
    }[r.status];
    return {
      '@type': 'Event',
      '@id': url,
      url,
      name: r.name,
      description: description(r),
      startDate: r.startTime
        ? zonedStart(r).toString({
            timeZoneName: 'never',
            smallestUnit: 'second',
          })
        : startDay(r),
      endDate: r.end,
      previousStartDate:
        status === 'EventRescheduled' ? r.previousStart : undefined,
      eventStatus: `https://schema.org/${status}`,
      location: { '@type': 'Place', name: r.venue, address: r.locality },
      organizer: {
        '@type': 'Organization',
        name: r.organizer.name,
        url: r.organizer.url,
      },
    };
  });
  const recurring = {
    '@type': 'Event',
    '@id': anchor(base, ballard.id),
    url: anchor(base, ballard.id),
    name: ballard.name,
    description: ballard.description,
    location: { '@type': 'Place', name: ballard.venue },
    eventSchedule: {
      '@type': 'Schedule',
      repeatFrequency: 'P1W',
      byDay: 'https://schema.org/Sunday',
      byMonth: ballard.months,
      startTime: ballard.time,
      scheduleTimezone: ballard.zone,
    },
  };
  return { '@context': 'https://schema.org', '@graph': [...events, recurring] };
}

// Wall-clock recurrence must follow Pacific daylight time in subscriber clients.
const pacificZone = `BEGIN:VTIMEZONE
TZID:America/Los_Angeles
BEGIN:DAYLIGHT
DTSTART:20070311T020000
TZOFFSETFROM:-0800
TZOFFSETTO:-0700
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
END:DAYLIGHT
BEGIN:STANDARD
DTSTART:20071104T020000
TZOFFSETFROM:-0700
TZOFFSETTO:-0800
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE`;

export function calendarFeed(records: Occurrence[], base: URL, at: Date) {
  const feed = new ICAL.Component('vcalendar');
  feed.addPropertyWithValue('version', '2.0');
  feed.addPropertyWithValue(
    'prodid',
    '-//Good Paddle//Pacific Northwest Paddle Races//EN',
  );
  feed.addPropertyWithValue(
    'x-wr-calname',
    'Good Paddle · Pacific Northwest races',
  );
  feed.addSubcomponent(new ICAL.Component(ICAL.parse(pacificZone)));
  function event(id: string, name: string, location: string, notes: string) {
    const item = new ICAL.Component('vevent');
    item.addPropertyWithValue('uid', `${id}@goodpaddle.com`);
    item.addPropertyWithValue('dtstamp', ICAL.Time.fromJSDate(at, true));
    item.addPropertyWithValue('summary', name);
    item.addPropertyWithValue('location', location);
    item.addPropertyWithValue('description', notes);
    item.addPropertyWithValue('url', anchor(base, id));
    feed.addSubcomponent(item);
    return item;
  }
  for (const { id, data: r } of publicRaces(records)) {
    const day = startDay(r);
    const multiDay = Boolean(r.end && r.end !== day);
    const notes = [
      multiDay && r.startTime ? `Starts ${r.startTime} (${r.timeZone})` : '',
      description(r),
    ]
      .filter(Boolean)
      .join('\n');
    const name = r.status === 'postponed' ? `Postponed: ${r.name}` : r.name;
    const item = event(id, name, `${r.venue}, ${r.locality}`, notes);
    item.addPropertyWithValue('sequence', r.revision ?? 0);
    item.addPropertyWithValue(
      'status',
      {
        scheduled: 'CONFIRMED',
        postponed: 'TENTATIVE',
        cancelled: 'CANCELLED',
      }[r.status],
    );
    // Multi-day listings specify an inclusive final day without a finish time.
    if (r.startTime && !multiDay) {
      item.addPropertyWithValue(
        'dtstart',
        ICAL.Time.fromJSDate(new Date(zonedStart(r).epochMilliseconds), true),
      );
    } else {
      item.addPropertyWithValue('dtstart', ICAL.Time.fromDateString(day));
      const exclusiveEnd = Temporal.PlainDate.from(r.end ?? day).add({
        days: 1,
      });
      item.addPropertyWithValue(
        'dtend',
        ICAL.Time.fromDateString(exclusiveEnd.toString()),
      );
    }
  }
  const weekly = event(
    ballard.id,
    ballard.name,
    ballard.venue,
    ballard.description,
  );
  weekly
    .addPropertyWithValue(
      'dtstart',
      ICAL.Time.fromDateTimeString(`2026-12-06T${ballard.time}:00`),
    )
    .setParameter('tzid', ballard.zone);
  weekly.addPropertyWithValue(
    'rrule',
    ICAL.Recur.fromString(
      `FREQ=YEARLY;BYMONTH=${ballard.months.join(',')};BYDAY=SU`,
    ),
  );
  return `${feed.toString()}\r\n`;
}
