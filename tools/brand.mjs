// Renders the brand images from their drawings in assets/brand/:
//   public/art/logo.png            the title of the first screen (transparent)
//   public/icons/icon-{192,512}.png  the installed app's icon
//   public/icons/apple-touch-icon.png, public/favicon.svg  the icon of the browser tab and of an iPad's home screen
// The title's letters are Lilita One (SIL Open Font License), fetched from
// Google Fonts while rendering, so this needs a network connection.
// Usage: node tools/brand.mjs   (CHROMIUM=/path/to/chromium if it is not /usr/sbin/chromium)
import { chromium } from '@playwright/test';
import { copyFileSync, readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../assets/brand/${name}`, import.meta.url), 'utf8');
const sized = (svg, width) => svg.replace('<svg ', `<svg width="${width}" `);
const page = (body) => `<!doctype html><link href="https://fonts.googleapis.com/css2?family=Lilita+One&display=block" rel="stylesheet">
<body style="margin:0;background:transparent"><div id="shot" style="display:inline-block;line-height:0">${body}</div></body>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/sbin/chromium' });
const tab = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const shoot = async (svg, width, path) => {
  await tab.setContent(page(sized(svg, width)));
  await tab.evaluate(() => document.fonts.ready);
  await tab.waitForTimeout(300);
  await tab.locator('#shot').screenshot({ path, omitBackground: true });
};
await shoot(read('logo.svg'), 1100, 'public/art/logo.png');
await shoot(read('icon.svg'), 512, 'public/icons/icon-512.png');
await shoot(read('icon.svg'), 192, 'public/icons/icon-192.png');
await shoot(read('icon.svg'), 180, 'public/icons/apple-touch-icon.png');
copyFileSync(new URL('../assets/brand/icon.svg', import.meta.url), 'public/favicon.svg');
await browser.close();
