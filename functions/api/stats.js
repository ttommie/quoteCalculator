/**
 * GET /api/stats?key=SECRET[&days=30]
 * A small table of quote actions per day. Only works with the secret key,
 * set as STATS_KEY in the Cloudflare project's settings.
 */
const ACTIONS = ['download', 'share', 'copy'];

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (!env.STATS_KEY || url.searchParams.get('key') !== env.STATS_KEY) {
    return new Response('Not found', { status: 404, headers });
  }
  if (!env.EVENTS) return new Response('The EVENTS store is not connected.', { status: 500, headers });

  const days = Math.min(Math.max(Number(url.searchParams.get('days')) || 30, 1), 90);
  const rows = [];
  const totals = Object.fromEntries(ACTIONS.map((a) => [a, 0]));
  for (let i = 0; i < days; i++) {
    const date = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const counts = await Promise.all(ACTIONS.map((a) => env.EVENTS.get(`${date}:${a}`)));
    const row = { date };
    ACTIONS.forEach((a, j) => { row[a] = Number(counts[j]) || 0; totals[a] += row[a]; });
    rows.push(row);
  }

  if (url.searchParams.get('format') === 'json') {
    return Response.json({ days: rows, totals }, { headers });
  }
  const cell = (r) => `<tr><td>${r.date}</td>${ACTIONS.map((a) => `<td>${r[a]}</td>`).join('')}</tr>`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quote stats</title><style>body{font:16px system-ui;margin:24px}table{border-collapse:collapse}td,th{padding:6px 14px;border-bottom:1px solid #ddd;text-align:right}td:first-child,th:first-child{text-align:left}tfoot td{font-weight:700}</style></head>
<body><h1>Quotes made, last ${days} days</h1><table><thead><tr><th>Date</th>${ACTIONS.map((a) => `<th>${a}</th>`).join('')}</tr></thead>
<tbody>${rows.map(cell).join('')}</tbody><tfoot>${cell({ date: 'Total', ...totals })}</tfoot></table></body></html>`;
  return new Response(html, { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}
