// Iteration 2 test: endpoint profiles — save, modify, load, delete.
const { launch, openSettings, fillField, clickOk, domClickByText, dumpOnFailure } = require('./helpers');

(async () => {
  let failures = 0;
  const { browser, page, errors } = await launch();
  const urlInput = () => page.locator(`.v-input:visible`, { has: page.locator(`.v-label:has-text("URL")`) }).first().locator('input');

  try {
    // configure a known-good endpoint
    await openSettings(page);
    await fillField(page, 'API Key', 'none');
    await fillField(page, 'URL', 'http://localhost:8090');
    await fillField(page, 'Model', 'default');

    // save as profile p1
    await fillField(page, 'Profile name', 'p1');
    await domClickByText(page, 'Save');
    await page.waitForTimeout(400);

    // mutate the URL
    await fillField(page, 'URL', 'http://changed.example.com');
    const changed = await urlInput().inputValue();
    if (changed !== 'http://changed.example.com') throw new Error('URL mutation failed: ' + changed);

    // load p1 back
    await fillField(page, 'Load profile', 'p1');
    await domClickByText(page, 'Load');
    await page.waitForTimeout(400);
    const restored = await urlInput().inputValue();
    if (restored !== 'http://localhost:8090') throw new Error('profile load did not restore URL: ' + restored);
    console.log('P1 profile save/load: OK');

    // delete profile
    await domClickByText(page, 'Delete');
    await page.waitForTimeout(400);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('profileStore') || '{"profiles":[]}').profiles);
    if (stored.length !== 0) throw new Error('profile not deleted: ' + JSON.stringify(stored));
    console.log('P2 profile delete: OK');
  } catch (e) { failures++; console.error('PROFILES FAIL:', e.message); await dumpOnFailure(page, 'profiles'); }

  if (errors.length) console.log('page errors:', errors.slice(0, 3));
  await browser.close();
  console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})();
