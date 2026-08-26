# Anna Fokidou Portfolio

Static portfolio site with a quiet, private analytics MVP.

## What is included

- `index.html` is the portfolio page.
- `analytics-client.js` tracks lightweight portfolio events.
- `netlify/functions/analytics.mjs` receives analytics requests through Netlify's modern geo-aware context.
- `netlify/lib/analytics-core.js` stores analytics visits and returns dashboard summaries.
- `dashboard/analytics.html` is the private analytics dashboard.
- `netlify.toml` configures Netlify static publishing and serverless functions.

## Analytics MVP

The analytics setup tracks one consolidated anonymous record per visit, including:

- anonymous browser and visit ids (no IP address is stored)
- active foreground time and maximum scroll depth
- country, region and city when Netlify provides them
- device, browser and operating-system categories
- referrer/UTM source, sections viewed and outbound portfolio links

It does not use cookies. The browser creates random browser and visit ids in `localStorage`; the function repeatedly overwrites one visit record instead of creating a new event for every time update.

## Deploy Flow

1. Push or upload this folder to the deployed portfolio project.
2. Make sure Netlify uses this folder as the site root.
3. In Netlify, add this environment variable:

   ```text
   ANALYTICS_DASHBOARD_TOKEN=choose-a-long-private-token
   ```

4. If the analytics function reports `MissingBlobsEnvironmentError`, add:

   ```text
   NETLIFY_SITE_ID=your-site-id
   NETLIFY_BLOBS_TOKEN=your-netlify-personal-access-token
   ```

5. Deploy the site.
6. Visit the portfolio once to confirm it loads.
7. Open the dashboard:

   ```text
   https://your-domain.com/dashboard/analytics.html
   ```

8. Enter the same dashboard token.

## Local Development

Install dependencies:

```bash
npm install
```

Run with Netlify Functions:

```bash
npm run dev
```

Then open:

```text
http://localhost:8888/
http://localhost:8888/dashboard/analytics.html
```

For local dashboard testing, set `ANALYTICS_DASHBOARD_TOKEN` before running the dev server.

## Privacy Note

This is a simple portfolio analytics tool, not a full analytics platform. It avoids names, emails, IP storage and fingerprinting. The random browser id identifies only a browser profile and can change when browser data is cleared or private browsing is used. Location is approximate and is stored only when Netlify provides it to the serverless function.

Anyone with both the dashboard URL and the private token can view the dashboard, so keep the token private.

## More Details

See `ANALYTICS_SETUP.md` for the analytics-specific notes.
