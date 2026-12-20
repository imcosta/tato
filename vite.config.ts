import { defineConfig, type Plugin } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { en } from './src/i18n/en';
import { es } from './src/i18n/es';

// With DEV_HTTPS=1 and a certificate in .cert/ (not in the repository) the server speaks https: a tablet on the
// local network only gets the microphone from a secure address.
const https = process.env.DEV_HTTPS && existsSync('.cert/key.pem')
  ? { key: readFileSync('.cert/key.pem'), cert: readFileSync('.cert/cert.pem') }
  : undefined;

// What a search engine and a shared link read. The page is a canvas, so its title and description are all the
// text there is: they come from the dictionaries ('page.title', 'page.description'). The build writes the page
// twice, in English at the root and in Spanish at es/ (the same game; only the head differs), so that a search
// in either language shows a result in that language.
// What needs a public address (canonical and alternate links, the shared picture, structured data, robots.txt,
// sitemap.xml) is only added with one: SITE_URL=https://example.com npm run build.
const site = process.env.SITE_URL?.replace(/\/+$/, '');
const PAGES = {
  en: { texts: en, path: '', locale: 'en_US', otherLocales: ['es_419', 'es_AR', 'es_ES'] },
  es: { texts: es, path: 'es/', locale: 'es_419', otherLocales: ['es_AR', 'es_ES', 'en_US'] },
} as const;
type PageLanguage = keyof typeof PAGES;
const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function headOf(language: PageLanguage): string {
  const { texts, path, locale, otherLocales } = PAGES[language];
  const title = attribute(texts['page.title']);
  const description = attribute(texts['page.description']);
  const tags = [
    `<meta name="description" content="${description}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Tato" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:locale" content="${locale}" />`,
    ...otherLocales.map((other) => `<meta property="og:locale:alternate" content="${other}" />`),
    '<meta name="twitter:card" content="summary_large_image" />',
  ];
  if (site) {
    const data = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Tato',
      url: `${site}/${path}`,
      description: texts['page.description'],
      applicationCategory: 'GameApplication',
      operatingSystem: 'Any',
      inLanguage: language,
      isAccessibleForFree: true,
      license: 'https://www.gnu.org/licenses/gpl-3.0.html',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      image: `${site}/social.jpg`,
    };
    tags.push(
      `<link rel="canonical" href="${site}/${path}" />`,
      ...Object.entries(PAGES).map(([other, page]) => `<link rel="alternate" hreflang="${other}" href="${site}/${page.path}" />`),
      `<link rel="alternate" hreflang="x-default" href="${site}/" />`,
      `<meta property="og:url" content="${site}/${path}" />`,
      `<meta property="og:image" content="${site}/social.jpg" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta name="twitter:image" content="${site}/social.jpg" />`,
      `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
    );
  }
  return tags.join('\n    ');
}

const HEAD = /<!-- site:head -->[\s\S]*?<!-- \/site:head -->/;
const withHead = (html: string, language: PageLanguage) =>
  html
    .replace(/<title>[^<]*<\/title>/, `<title>${attribute(PAGES[language].texts['page.title'])}</title>`)
    .replace(HEAD, `<!-- site:head -->\n    ${headOf(language)}\n    <!-- /site:head -->`);

function siteHead(): Plugin {
  let outDir = 'dist';
  return {
    name: 'site-head',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: (html) => withHead(html, 'en'),
    // After the page is written and before the service worker lists the files: the Spanish page is the English
    // one with its own head, marked so that the game leaves its title alone, and reading its files from the root.
    writeBundle() {
      const page = withHead(readFileSync(resolve(outDir, 'index.html'), 'utf8'), 'es')
        .replace('<html lang="en">', '<html lang="es" data-page-language="es">')
        .replace('<meta charset="utf-8" />', '<meta charset="utf-8" />\n    <base href="../" />');
      mkdirSync(resolve(outDir, 'es'), { recursive: true });
      writeFileSync(resolve(outDir, 'es/index.html'), page);
      if (!site) return;
      const urls = Object.values(PAGES).map((p) => `<url><loc>${site}/${p.path}</loc></url>`).join('');
      writeFileSync(resolve(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
      writeFileSync(
        resolve(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`,
      );
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION ?? JSON.parse(readFileSync('package.json', 'utf8')).version),
    __BUILD_DAY__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  server: { https },
  preview: { https },
  build: { chunkSizeWarningLimit: 2500 },
  plugins: [
    siteHead(),
    VitePWA({
      // 'prompt': a new version waits until the game applies it (src/data/update.ts), never in the middle of a game.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['worklets/*.js', 'icons/*.png', 'art/*.png', 'sound/**/*.mp3'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,mp3,webmanifest}'], maximumFileSizeToCacheInBytes: 6_000_000 },
      manifest: {
        // A manifest has one language, so the name is the one every language shares.
        name: 'Tato',
        short_name: 'Tato',
        description: 'A touch-and-play game for young children who do not talk much yet.',
        lang: 'en',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#bfe3f5',
        theme_color: '#e5383b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
