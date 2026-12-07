import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { raceId, raceSchema } from './lib/races';
const shared = {
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  draft: z.boolean().default(false),
};
export const collections = {
  venues: defineCollection({
    loader: glob({
      base: './src/content/venues',
      pattern: '*.json',
      generateId: ({ entry }) => raceId(entry),
    }),
    schema: z.strictObject({
      name: z.string().min(1),
      waterways: z.array(z.string().min(1)).min(1),
      point: z.tuple([
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
      ]),
      source: z.httpUrl(),
      checked: z.iso.date(),
      recordId: z.string().optional(),
    }),
  }),
  races: defineCollection({
    loader: glob({
      base: './src/content/races',
      pattern: '**/*.json',
      generateId: ({ entry }) => raceId(entry),
    }),
    schema: raceSchema,
  }),
  pages: defineCollection({
    loader: glob({
      pattern: '**/*.md',
      generateId: ({ entry }) => entry.replace(/\.md$/, ''),
      base: './src/content/pages',
    }),
    schema: ({ image }) =>
      z.object({
        ...shared,
        hero: z
          .object({ image: image(), alt: z.string().trim().min(1) })
          .optional(),
        navLabel: z.string().trim().min(1).optional(),
        navOrder: z.number().optional(),
        eyebrow: z.string().optional(),
      }),
  }),
  posts: defineCollection({
    loader: glob({
      pattern: '**/*.md',
      generateId: ({ entry }) => entry.replace(/\.md$/, ''),
      base: './src/content/posts',
    }),
    schema: z.object({
      ...shared,
      published: z.coerce.date(),
      story: z
        .strictObject({
          byline: z.string().trim().min(1),
          subject: z.discriminatedUnion('kind', [
            z.strictObject({
              kind: z.literal('race'),
              id: z.string(),
              edition: z.string(),
            }),
            z.strictObject({
              kind: z.literal('series'),
              id: z.string(),
              editions: z.array(z.string()).min(1).optional(),
              period: z.string().trim().min(1).optional(),
            }),
          ]),
          results: z
            .url({
              protocol: /^https$/,
              hostname: /^(?:[a-z0-9-]+\.)*paddlerace\.org$/,
            })
            .optional(),
        })
        .optional(),
    }),
  }),
};
