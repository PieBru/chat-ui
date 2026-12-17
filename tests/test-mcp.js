// Iteration 1 tests: operator config flow, basic chat, browser-native MCP + agentic loop.
const { launch, openSettings, fillField, fillLastField, clickOk, send, chatBotLength, waitReplyContains, dumpOnFailure, domClickByText, ART } = require('./helpers');
const fs = require('fs');

(async () => {
  let failures = 0;
  const { browser, context, page, errors } = await launch();

  // ---- Test A: operator config flow through the real UI ----
  try {
    await openSettings(page);
    await fillField(page, 'API Key', 'none');
    await fillField(page, 'URL', 'http://localhost:8090');
    await fillField(page, 'Path', '/v1/chat/completions');
    await fillField(page, 'Model', 'default');
    await clickOk(page);
    console.log('A1 config via UI: OK');
  } catch (e) { failures++; console.error('A1 config FAIL:', e.message); await dumpOnFailure(page, 'A1-config'); }

  // ---- Test B: basic chat against real backend (assert on a token not present in the prompt) ----
  let lenBefore = 0;
  try {
    lenBefore = await chatBotLength(page);
    await send(page, 'what is 17+5? reply with just the number');
    await waitReplyContains(page, '22', 150000, lenBefore);
    console.log('B1 basic chat reply: OK');
  } catch (e) { failures++; console.error('B1 basic chat FAIL:', e.message); await dumpOnFailure(page, 'B1-chat'); }

  // ---- Test C: add MCP server via UI and connect ----
  try {
    await openSettings(page);
    await domClickByText(page, 'Add Server');
    await page.waitForTimeout(400);
    await fillField(page, 'Name', 'fixture');            // 'Name' label only exists in the MCP row
    await fillLastField(page, 'URL', 'http://127.0.0.1:8124/mcp'); // last URL field = MCP row
    await domClickByText(page, 'Connect');
    await page.waitForTimeout(2500); // connect: initialize + initialized + tools/list
    await clickOk(page);
    // reopen + expand panels: the MCP checkbox lives in an expansion panel that may have collapsed
    await openSettings(page);
    const mcpBox = page.locator('.v-checkbox', { has: page.locator('.v-label:has-text("MCP")') }).first();
    await mcpBox.waitFor({ state: 'visible', timeout: 15000 });
    console.log('C1 MCP server connect via UI: OK');
  } catch (e) { failures++; console.error('C1 MCP connect FAIL:', e.message); await dumpOnFailure(page, 'C1-mcp-connect'); }

  // ---- Test D: agentic loop — model must call the echo tool through our browser client ----
  try {
    const mcpBox = page.locator('.v-checkbox', { has: page.locator('.v-label:has-text("MCP")') }).first();
    if (!(await mcpBox.isVisible())) {
      await openSettings(page);
    }
    await mcpBox.evaluate(el => el.querySelector('input').click());
    await clickOk(page);

    lenBefore = await chatBotLength(page);
    await send(page, 'call the echo tool with the text hello-mcp and then tell me exactly what it returned');
    await waitReplyContains(page, 'ECHO:hello-mcp', 180000, lenBefore);
    console.log('D1 agentic loop (browser MCP): OK');
  } catch (e) { failures++; console.error('D1 agentic loop FAIL:', e.message); await dumpOnFailure(page, 'D1-agentic'); }

  // ---- page errors (informational) ----
  const interesting = errors.filter(e => !e.includes('favicon') && !e.includes('net::ERR'));
  if (interesting.length) fs.writeFileSync(`${ART}/console-errors.log`, interesting.join('\n'));

  await browser.close();
  console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})();
