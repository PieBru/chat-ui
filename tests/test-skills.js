// Iteration 3 tests: skills (system-prompt injection, E2E) + reasoning_effort request wiring.
const { launch, openSettings, fillField, clickOk, send, chatBotLength, waitReplyContains, dumpOnFailure, domClickByText, ART } = require('./helpers');
const fs = require('fs');

(async () => {
  let failures = 0;
  const { browser, context, page, errors } = await launch();

  // capture completion request bodies while passing them through
  const bodies = [];
  await page.route('**/chat/completions', async (route) => {
    try { bodies.push(route.request().postDataJSON()); } catch {}
    await route.continue();
  });

  // ---- endpoint config (needed for real backend) ----
  await openSettings(page);
  await fillField(page, 'API Key', 'none');
  await fillField(page, 'URL', 'http://localhost:8090');
  await fillField(page, 'Path', '/v1/chat/completions');
  await fillField(page, 'Model', 'default');

  // ---- S1: create skill via UI ----
  try {
    await domClickByText(page, 'Add Skill');
    await page.waitForTimeout(400);
    await fillField(page, 'Skill name', 'banana');
    await fillField(page, 'Instructions', 'Always start every answer with the word BANANA.');
    await clickOk(page);
    console.log('S1 skill created via UI: OK');
  } catch (e) { failures++; console.error('S1 FAIL:', e.message); await dumpOnFailure(page, 'S1-skill-create'); }

  // ---- S2: select skill, send, assert injected system message + behavior ----
  let lenBefore = 0;
  try {
    await openSettings(page); // reopen: Skill combobox lives in the Advanced panel
    await fillField(page, 'Skill', 'banana');
    await clickOk(page);
    lenBefore = await chatBotLength(page);
    await send(page, 'what is 3+3? reply with just the number');
    await waitReplyContains(page, 'BANANA', 150000, lenBefore);
    const sys = bodies.at(-1)?.messages?.[0];
    if (!sys || sys.role !== 'system' || !sys.content.includes('BANANA')) {
      throw new Error('request did not carry skill system message: ' + JSON.stringify(sys).slice(0, 120));
    }
    console.log('S2 skill injection (body + behavior): OK');
  } catch (e) { failures++; console.error('S2 FAIL:', e.message); await dumpOnFailure(page, 'S2-skill-inject'); }

  // ---- R1: reasoning effort reaches the request body ----
  try {
    await openSettings(page);
    await fillField(page, 'Reasoning Effort', 'low');
    await clickOk(page);
    lenBefore = await chatBotLength(page);
    await send(page, 'what is 4+4? reply with just the number');
    await page.waitForFunction(({ prev }) => (document.querySelector('.chat-bot')?.innerText || '').length > prev, { prev: lenBefore }, { timeout: 150000, polling: 1000 });
    const withLow = bodies.filter(b => b.reasoning_effort === 'low');
    if (!withLow.length) throw new Error('no request carried reasoning_effort=low; bodies: ' + bodies.length);
    console.log('R1 reasoning_effort=low in body: OK');
  } catch (e) { failures++; console.error('R1 FAIL:', e.message); await dumpOnFailure(page, 'R1-reasoning'); }

  // ---- R2: reasoning effort 'false' maps to chat_template_kwargs.enable_thinking=false ----
  try {
    await openSettings(page);
    await fillField(page, 'Reasoning Effort', 'false');
    await clickOk(page);
    lenBefore = await chatBotLength(page);
    await send(page, 'what is 5+5? reply with just the number');
    await page.waitForFunction(({ prev }) => (document.querySelector('.chat-bot')?.innerText || '').length > prev, { prev: lenBefore }, { timeout: 150000, polling: 1000 });
    const withFalse = bodies.filter(b => b.chat_template_kwargs && b.chat_template_kwargs.enable_thinking === false);
    if (!withFalse.length) throw new Error('no request carried chat_template_kwargs.enable_thinking=false');
    console.log('R2 reasoning_effort=false -> enable_thinking: OK');
  } catch (e) { failures++; console.error('R2 FAIL:', e.message); await dumpOnFailure(page, 'R2-reasoning-false'); }

  if (errors.length) fs.writeFileSync(`${ART}/console-errors-skills.log`, errors.join('\n'));
  await browser.close();
  console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})();
