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
// text there is: they come from the dictionaries ('page.title', 'page.description').
//
// By default the build writes the page twice, in English at the root and in Spanish at es/ (the same game; only
// the head differs), so that a search in either language shows a result in that language.
//
// What needs a public address (canonical and alternate links, the shared picture, structured data, robots.txt,
// sitemap.xml) is only added with one:
//   SITE_URL=https://example.com         the address of this build
//   SITE_LANGUAGE=es                     the language of its root page (default: en)
//   SITE_ALTERNATE=https://example.org   the address of the same game built in the other language; with it,
//                                        the two builds point at each other
// Trimmed: a value pasted into a hosting panel often carries a space.
const address = (value: string | undefined) => value?.trim().replace(/\/+$/, '') || undefined;
const site = address(process.env.SITE_URL);
const alternate = site ? address(process.env.SITE_ALTERNATE) : undefined;
const PAGES = {
  en: { texts: en, locale: 'en_US', otherLocales: ['es_419', 'es_AR', 'es_ES'] },
  es: { texts: es, locale: 'es_419', otherLocales: ['es_AR', 'es_ES', 'en_US'] },
} as const;
type PageLanguage = keyof typeof PAGES;
const rootLanguage: PageLanguage = process.env.SITE_LANGUAGE?.trim().toLowerCase() === 'es' ? 'es' : 'en';
/** Whether the Spanish page of es/ is the Spanish page of this site: when the root is English and no other site has it. */
const spanishFolder = rootLanguage === 'en' && !alternate;
/** The public address of the page in a language, if there is one. */
function urlOf(language: PageLanguage): string | undefined {
  if (!site) return undefined;
  if (language === rootLanguage) return `${site}/`;
  if (alternate) return `${alternate}/`;
  return spanishFolder ? `${site}/es/` : undefined;
}
const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function headOf(language: PageLanguage): string {
  const { texts, locale, otherLocales } = PAGES[language];
  const title = attribute(texts['page.title']);
  const description = attribute(texts['page.description']);
  const picture = attribute(texts['page.picture']);
  const tags = [
    `<meta name="description" content="${description}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Tato" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:locale" content="${locale}" />`,
    ...otherLocales.map((other) => `<meta property="og:locale:alternate" content="${other}" />`),
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    '<meta name="twitter:creator" content="@imcosta" />',
  ];
  const url = urlOf(language);
  if (site && url) {
    const data = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Tato',
      url,
      description: texts['page.description'],
      applicationCategory: 'GameApplication',
      operatingSystem: 'Any',
      inLanguage: language,
      isAccessibleForFree: true,
      license: 'https://www.gnu.org/licenses/gpl-3.0.html',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      image: `${site}/social.jpg`,
    };
    const languages = (Object.keys(PAGES) as PageLanguage[]).filter((other) => urlOf(other));
    tags.push(
      `<link rel="canonical" href="${url}" />`,
      ...(languages.length > 1
        ? [
            ...languages.map((other) => `<link rel="alternate" hreflang="${other}" href="${urlOf(other)}" />`),
            `<link rel="alternate" hreflang="x-default" href="${urlOf('en')}" />`,
          ]
        : []),
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${site}/social.jpg" />`,
      '<meta property="og:image:type" content="image/jpeg" />',
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta property="og:image:alt" content="${picture}" />`,
      `<meta name="twitter:image" content="${site}/social.jpg" />`,
      `<meta name="twitter:image:alt" content="${picture}" />`,
      `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
    );
  }
  return tags.join('\n    ');
}

const HEAD = /<!-- site:head -->[\s\S]*?<!-- \/site:head -->/;
/** The page with the head of a language. A Spanish page is marked, so that the game leaves its title alone. */
const withHead = (html: string, language: PageLanguage) =>
  html
    .replace(/<html lang="[^"]*"[^>]*>/, language === 'en' ? '<html lang="en">' : `<html lang="${language}" data-page-language="${language}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${attribute(PAGES[language].texts['page.title'])}</title>`)
    .replace(HEAD, `<!-- site:head -->\n    ${headOf(language)}\n    <!-- /site:head -->`);

function siteHead(): Plugin {
  let outDir = 'dist';
  return {
    name: 'site-head',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: (html) => withHead(html, rootLanguage),
    // After the page is written and before the service worker lists the files: the page of es/ is the root's
    // with the Spanish head, reading its files from the root. Every build has it, so that a link to es/ keeps
    // working; when the Spanish page lives elsewhere (the root, or the other site) its canonical link says so.
    writeBundle() {
      const page = withHead(readFileSync(resolve(outDir, 'index.html'), 'utf8'), 'es')
        .replace('<meta charset="utf-8" />', '<meta charset="utf-8" />\n    <base href="../" />');
      mkdirSync(resolve(outDir, 'es'), { recursive: true });
      writeFileSync(resolve(outDir, 'es/index.html'), page);
      if (!site) return;
      const urls = [`${site}/`, ...(spanishFolder ? [`${site}/es/`] : [])].map((url) => `<url><loc>${url}</loc></url>`).join('');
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
        description: PAGES[rootLanguage].texts['page.description'],
        lang: rootLanguage,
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
