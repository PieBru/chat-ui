# E2E tests (Playwright)

Simulates operator activity through the real UI: config dialog, chat, MCP tool loop,
profiles, skills, reasoning effort, vision. Runs against a real OpenAI-compatible backend.

## Prerequisites

- `npm i playwright@1.66.0` (chromium: `npx playwright install chromium`)
- A static server on port 8123 serving the repo root:
  `python3 -m http.server 8123 --bind 127.0.0.1`
- A real LLM backend (default `http://localhost:8090/v1`, model `default`) — see
  `example/config/custom.json`
- The MCP fixture server for the agentic test:
  `node tests/mcp-server.js` (listens on 127.0.0.1:8124, tools: echo/add)

## Run

```bash
cd tests
node test-mcp.js       # config via UI, basic chat, MCP connect, agentic tool loop
node test-profiles.js  # profile save/load/delete
node test-skills.js    # skill injection + reasoning_effort wiring
node test-vision.js    # image attach + read number from image
```

Screenshots/DOM dumps of failures land in `tests/artifacts/`.
`BASE_URL` env overrides the page URL if you serve the repo on another port.
