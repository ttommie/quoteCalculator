/**
 * POST /api/event  {"action":"download"|"share"|"copy"|"email"|"text"}
 * Adds one to today's count for that action in the EVENTS store (Cloudflare KV).
 * Stores only "date:action" -> count. Nothing about the user or the quote.
 */
const ACTIONS = new Set(['download', 'share', 'copy', 'email', 'text']);

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return new Response('Forbidden', { status: 403 });
  }
  const body = await request.text();
  if (body.length > 200) return new Response('Too large', { status: 413 });

  let action;
  try {
    ({ action } = JSON.parse(body));
  } catch {
    // falls through to the check below
  }
  if (!ACTIONS.has(action)) return new Response('Bad request', { status: 400 });

  if (env.EVENTS) {
    const key = `${new Date().toISOString().slice(0, 10)}:${action}`;
    const count = Number(await env.EVENTS.get(key)) || 0;
    await env.EVENTS.put(key, String(count + 1));
  }
  return new Response(null, { status: 204 });
}
