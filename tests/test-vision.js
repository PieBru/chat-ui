// Iteration 4 test: vision — attach an image with a number, model must read it.
const { launch, openSettings, fillField, clickOk, send, chatBotLength, waitReplyContains, dumpOnFailure } = require('./helpers');

(async () => {
  let failures = 0;
  const { browser, page, errors } = await launch();

  try {
    await openSettings(page);
    await fillField(page, 'API Key', 'none');
    await fillField(page, 'URL', 'http://localhost:8090');
    await fillField(page, 'Path', '/v1/chat/completions');
    await fillField(page, 'Model', 'default');
    await clickOk(page);

    // attach the generated image via the (hidden) file input in the composer
    await page.setInputFiles('.input-box input[type=file]', require('path').join(__dirname, 'number.png'));
    await page.waitForTimeout(800); // let the resize pipeline produce the data URL

    const lenBefore = await chatBotLength(page);
    await send(page, 'what number is written in this image? reply with just the number');
    await waitReplyContains(page, '42', 180000, lenBefore);
    console.log('V1 vision reply reads the number: OK');
  } catch (e) { failures++; console.error('V1 vision FAIL:', e.message); await dumpOnFailure(page, 'V1-vision'); }

  if (errors.length) console.log('page errors:', errors.slice(0, 3));
  await browser.close();
  console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})();
