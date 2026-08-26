import analyticsCore from "../lib/analytics-core.js";
import { getStore } from "@netlify/blobs";

const { handler, configureAnalyticsStore } = analyticsCore;
configureAnalyticsStore(getStore);

export default async function analytics(request, context) {
  const url = new URL(request.url);
  const body = request.method === "GET" || request.method === "HEAD"
    ? ""
    : await request.text();

  const event = {
    httpMethod: request.method,
    body,
    headers: Object.fromEntries(request.headers.entries()),
    queryStringParameters: Object.fromEntries(url.searchParams.entries()),
  };

  const result = await handler(event, { geo: context.geo });

  return new Response(result.body, {
    status: result.statusCode,
    headers: result.headers,
  });
}
