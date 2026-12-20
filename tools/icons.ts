// Generates the app icons from the cat's head.
// Usage: npx tsx tools/icons.ts   (or: npm run icons)

import { chromium } from '@playwright/test';
import { existsSync } from 'node:fs';
import { CAT_SHEET } from '../src/art/cat';
import { toSvg } from '../src/art/svg';

const systemChromium = ['/usr/sbin/chromium', '/usr/bin/chromium'].find((path) => existsSync(path));
const browser = await chromium.launch({ executablePath: systemChromium });

for (const side of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: side, height: side } });
  // Red background, with the head inside the safe zone of adaptive icons.
  await page.setContent(
    `<body style="margin:0;background:#e5383b;display:flex;align-items:center;justify-content:center;height:100vh">
      <div style="width:66%;display:flex">${toSvg(CAT_SHEET['cat-head-awake']!).replace('<svg ', '<svg style="width:100%;height:auto" ')}</div>
    </body>`,
  );
  await page.screenshot({ path: `public/icons/icon-${side}.png` });
  await page.close();
}
await browser.close();
