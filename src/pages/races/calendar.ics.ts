import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { calendarFeed } from '../../lib/race-feeds';

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('A site URL is required for the race calendar');
  const at = new Date(process.env.CALENDAR_BUILD_AT ?? Date.now());
  return new Response(calendarFeed(await getCollection('races'), site, at), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  });
};
