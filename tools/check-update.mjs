// Checks the update path against a real build: a game that is being played is not reloaded when a new
// version arrives, and the version is applied on the play button's screen. Run: node tools/check-update.mjs
import { execSync, spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 5190;
const build = (version) => execSync('npx vite build', { env: { ...process.env, APP_VERSION: version }, stdio: 'ignore' });
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) process.exitCode = 1;
};

build('test-1');
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium' });
try {
  await new Promise((r) => setTimeout(r, 2500));
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://localhost:${PORT}/?nomic`);
  await page.waitForFunction(() => window.__game?.game.scene.isActive('Boot'));
  page.on('framenavigated', () => console.log('     (page loaded)'));
  await page.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r?.active), null, { timeout: 60_000, polling: 500 });
  const label = () => page.evaluate(() => window.__game.updates.label);
  check((await label()).startsWith('test-1'), 'the first version is running');

  // The child is playing.
  await page.evaluate(() => void window.__game.game.scene.getScene('Boot').scene.start('House'));
  await page.waitForFunction(() => window.__game.game.scene.isActive('House'));
  await page.evaluate(() => (window.__mark = true));

  build('test-2');
  await page.waitForFunction(() => window.__game.updates.look().then(() => window.__game.updates.ready), null, { timeout: 60_000, polling: 1000 });
  await new Promise((r) => setTimeout(r, 1500));
  check(await page.evaluate(() => window.__mark === true && window.__game.game.scene.isActive('House')), 'a new version waits while a game is on: no reload');
  check((await label()).startsWith('test-1'), 'the game being played is still the old version');

  // Back on the play button's screen the new version comes in.
  await page.evaluate(() => void window.__game.game.scene.getScene('House').scene.start('Boot'));
  await page.waitForFunction(() => window.__mark === undefined && window.__game?.updates.label.startsWith('test-2'), null, { timeout: 30_000 });
  check(true, 'on the play screen the page reloads into the new version');
  await page.waitForFunction(() => window.__game.game.scene.isActive('Boot'));
  await new Promise((r) => setTimeout(r, 2000));
  check(await page.evaluate(() => !window.__game.updates.ready && window.__game.game.scene.isActive('Boot')), 'and it does not reload again');
} finally {
  await browser.close();
  process.kill(-server.pid);
}
