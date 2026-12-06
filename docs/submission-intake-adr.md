# ADR 0004 — Collect venue suggestions and paddler stories

**Status** Proposed, December 6, 2026.

## Decision

Use two static HTML forms at `/races/submit/`. Netlify Forms collects the entries in the site's private Forms inbox and handles spam filtering. Keep the existing contact email as an alternative. A direct email works for a conversation, but a form can ask for the venue, waterway and organizer source together, or collect a story, season, byline and reply address in one submission. Editors can review submissions in the dashboard. Email notifications are optional.

Treat every venue suggestion as a lead. Check the organizer's current-edition instructions before labeling a launch confirmed under [ADR 0002](race-discovery-adr.md). For a story, contact the contributor for approval of the final text and byline under [ADR 0003](paddler-race-stories-adr.md). Keep email addresses and original submissions in the private inbox. Only approved material goes into the public repository. Editors can remove submissions after follow-up.

## Cost and alternatives

GoodPaddle's signed-in team reported a credit-based Netlifriend plan on December 6, 2026. Netlify lists Forms submissions as free and unlimited on credit-based plans. This decision adds no application database, migrations or cross-provider API. The static site's POST handler depends on Netlify hosting and form detection. [Forms usage and billing](https://docs.netlify.com/manage/forms/usage-and-billing/)

Netlify Database is available on credit-based plans. Storage is currently free. Active compute and bandwidth draw on the team's shared credits. Managed Postgres would fit a future workflow with editorial assignments and searchable review states. [Database billing](https://docs.netlify.com/build/data-and-storage/netlify-database/billing-and-usage/)

Cloudflare Workers and D1 are an alternative if intake needs to operate independently of the web host. Workers Free includes a daily request allowance and D1 Free includes 5 million rows read and 100,000 rows written daily with 5 GB total storage. That design adds an endpoint, validation, abuse controls, migrations and a private review interface. Revisit it when those workflow or portability needs arise. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

## Release check

Enable form detection under the site's Forms settings and deploy the static pages. Confirm that both named forms are registered. Verify a venue and story submission arrive in their respective private inboxes before advertising intake. Use test text and remove the test entries. The receipt is Netlify's standard success page. An AWS-only deployment would need an intake endpoint before serving these forms.
