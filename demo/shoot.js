const { chromium } = require(process.argv[2] + '/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.TRC_CHROME || process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell' });
  const p = await b.newPage({ viewport: { width: 1000, height: 1600 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  for (const [q, out] of process.argv.slice(3).map((a) => a.split('@'))) {
    await p.goto('file://' + __dirname + '/index.html?' + q); await p.waitForTimeout(800);
    const box = await p.locator('#stack').boundingBox();
    const ann = q.includes('annotate=1');
    if (ann) await p.waitForSelector('body[data-ready="1"]', { timeout: 5000 });
    const h = ann ? await p.evaluate(() => parseFloat(document.body.style.minHeight)) : box.y + box.height + 16;
    await p.screenshot({ path: out, clip: { x: 0, y: 0, width: ann ? 580 : Math.ceil(box.x + box.width + 16), height: Math.ceil(h) } });
  }
  console.log('errors:', errs); await b.close();
})();
