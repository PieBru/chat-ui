// Minimal stateless MCP server over Streamable HTTP (JSON responses) for testing chat-ui.
// Tools: echo(text) -> "ECHO:<text>", add(a,b) -> "SUM:<n>". CORS enabled for browser tests.
const http = require('http');
const PORT = 8124;

const TOOLS = [
  { name: 'echo', description: 'Echo back the given text', inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'Text to echo' } }, required: ['text'] } },
  { name: 'add', description: 'Add two numbers', inputSchema: { type: 'object', properties: { a: { type: 'number', description: 'First number' }, b: { type: 'number', description: 'Second number' } }, required: ['a', 'b'] } },
];

const rpc = (id, result) => ({ jsonrpc: '2.0', id, result });
const err = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

function handle(body) {
  const { id, method, params } = body;
  switch (method) {
    case 'initialize':
      return rpc(id, { protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'test-fixture', version: '1.0.0' } });
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return null; // notification -> 202
    case 'tools/list':
      return rpc(id, { tools: TOOLS });
    case 'tools/call': {
      const args = params?.arguments || {};
      if (params?.name === 'echo') return rpc(id, { content: [{ type: 'text', text: `ECHO:${args.text ?? ''}` }] });
      if (params?.name === 'add') return rpc(id, { content: [{ type: 'text', text: `SUM:${Number(args.a) + Number(args.b)}` }] });
      return err(id, -32602, `unknown tool ${params?.name}`);
    }
    default:
      return err(id, -32601, `method not found: ${method}`);
  }
}

http.createServer((req, res) => {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, MCP-Session-Id, MCP-Protocol-Version');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  let data = '';
  req.on('data', (c) => (data += c));
  req.on('end', () => {
    let msg;
    try { msg = JSON.parse(data); } catch { res.writeHead(400); return res.end('bad json'); }
    const out = handle(msg);
    if (out === null) { res.writeHead(202); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
}).listen(PORT, '127.0.0.1', () => console.log(`MCP fixture on http://127.0.0.1:${PORT}/mcp`));
