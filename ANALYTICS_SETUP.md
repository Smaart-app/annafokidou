# Quiet Portfolio Analytics MVP

## What is tracked

- One consolidated record per visit (updates overwrite the same record)
- A random anonymous browser id stored in `localStorage`
- Referrer domain and UTM fields
- Country, region and city when available from Netlify geo data
- Device category, browser and operating-system category (the raw user-agent is not stored)
- Sections viewed and external portfolio links opened
- Maximum scroll depth
- Active foreground time; hidden tabs do not add time

The browser script does not use cookies. It creates a random browser id and a visit id in `localStorage`; a new visit starts after 30 minutes without a visit update. It does not intentionally collect names, emails or IP addresses. Location is approximate and is collected only when Netlify makes geo data available to the function. A browser id identifies a browser profile, not a person or a physical device, and changes if site data is cleared or a private window is used.

The function receives a short update while a visible visit is active, but stores it at the same `visits/YYYY-MM-DD/VISIT_ID.json` key. The dashboard therefore shows one row with the latest duration instead of a new row for every heartbeat. Historical event-format data remains readable for aggregate totals.

## Files

- `analytics-client.js` sends quiet browser events.
- `netlify/functions/analytics.mjs` uses the modern Netlify request/context API so full geo data, including city when available, reaches the analytics core.
- `netlify/lib/analytics-core.js` stores visits and returns private summaries.
- `dashboard/analytics.html` shows the private dashboard.
- `netlify.toml` tells Netlify where the static site and functions live.

## Netlify setup

1. Deploy this folder to Netlify.
2. Add an environment variable:

   ```text
   ANALYTICS_DASHBOARD_TOKEN=choose-a-long-private-token
   ```

3. If Netlify shows a `MissingBlobsEnvironmentError`, add these environment variables too:

   ```text
   NETLIFY_SITE_ID=your-site-id
   NETLIFY_BLOBS_TOKEN=your-netlify-personal-access-token
   ```

   You can find the site id in Netlify under `Project configuration -> Project details -> Site ID`.
   Create the token under `User settings -> Applications -> Personal access tokens`.

4. Open the dashboard after deploy:

   ```text
   https://your-site.netlify.app/dashboard/analytics.html
   ```

5. Enter the same token in the dashboard. The token is saved only in your browser local storage.

## Local development

Install dependencies once:

```bash
npm install
```

Run locally with Netlify Functions:

```bash
npm run dev
```

Then open:

```text
http://localhost:8888/
http://localhost:8888/dashboard/analytics.html
```

For local dashboard testing, set `ANALYTICS_DASHBOARD_TOKEN` before running `npm run dev`.
