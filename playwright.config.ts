import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Audio that Chrome uses as the simulated microphone; e2e/setup.ts generates it.
export const FAKE_AUDIO = join(tmpdir(), 'tato-microphone.wav');

// E2E_PORT lets several runs work side by side, each with its own dev server.
const port = Number(process.env.E2E_PORT ?? 5199);
// E2E_URL runs the tests against a dev server that is already up (Vite allows one per project),
// for example the https one a tablet is using.
const running = process.env.E2E_URL;

const systemChromium = ['/usr/sbin/chromium', '/usr/bin/chromium'].find((path) => existsSync(path));

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/setup.ts',
  timeout: 30_000,
  // One at a time: software rendering is slow and in parallel the timings do not hold.
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: running ?? `http://localhost:${port}`,
    ignoreHTTPSErrors: !!running,
    viewport: { width: 1920, height: 1200 },
    hasTouch: true,
    // The tests read the Spanish texts; the game follows the browser's language until an adult chooses one.
    locale: 'es-AR',
    launchOptions: {
      executablePath: systemChromium,
      args: [
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        `--use-file-for-fake-audio-capture=${FAKE_AUDIO}`,
        '--autoplay-policy=no-user-gesture-required',
        '--enable-unsafe-swiftshader',
      ],
    },
  },
  webServer: running
    ? undefined
    : {
        command: `npx vite --port ${port} --strictPort`,
        url: `http://localhost:${port}`,
        reuseExistingServer: true,
      },
});
