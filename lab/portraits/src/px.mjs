// Pixellab's MCP server over plain HTTP. The key is read from PIXELLAB_API_KEY.
let sid, n = 0;
const post = async (body) => {
  const r = await fetch('https://api.pixellab.ai/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${process.env.PIXELLAB_API_KEY}`, ...(sid ? { 'mcp-session-id': sid } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', ...body }),
  });
  sid = r.headers.get('mcp-session-id') ?? sid;
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${t.slice(0, 300)}`);
  if (!t) return null;
  const all = t.startsWith('{') ? [JSON.parse(t)] : t.split('\n').filter((l) => l.startsWith('data:')).map((l) => JSON.parse(l.slice(5)));
  const m = all.find((x) => x.id === body.id) ?? all.at(-1);
  if (m?.error) throw new Error(JSON.stringify(m.error));
  return m?.result;
};
export const rpc = (method, params = {}) => post({ id: ++n, method, params });
export async function open() {
  await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'script', version: '1' } });
  await post({ method: 'notifications/initialized' });
}
