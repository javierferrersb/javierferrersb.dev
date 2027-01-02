/**
 * Makes the pictures that apps show for a link, in `public/share/`: one for the site and one for each project.
 * They are the real pages in the dark colours, with larger text. Start `npm run dev` first, then run `npm run share`.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:4321';
const out = new URL('../public/share/', import.meta.url);
// The pages are smaller than the picture and sharper, so that the dots are large enough for a small preview.
const SIZE = { width: 1200, height: 630 };
const sizes = { home: 800, project: 600 };
/** The moment when the flag looks best, in milliseconds. */
const MOMENT = 14800;

const shared = `
  .edge, body > header, footer, ::-webkit-scrollbar, astro-dev-toolbar { display: none !important; }
  html, body, main { padding: 0 !important; margin: 0 !important; overflow: hidden !important; }
  body::after { content: ''; position: fixed; inset: 0; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.1); }
`;
const home = `
  .section { display: none !important; }
  .hero { min-height: 0; height: 420px; margin: 0; padding: 0 0 45px; }
  .hero .wrap { width: auto; margin: 0; padding: 0 48px; }
  .hero h1 { font-size: 109px; }
  .hero p { font-size: 31px; color: #c3c8d2; }
  .flag { filter: brightness(1.15); }
`;
const project = `
  .onward, .actions, .prose, .reel, .show, .meta, .project header .short { display: none !important; }
  .wrap { width: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }
  .figure { width: 600px !important; height: 196px !important; margin: 0 !important; border-radius: 0 !important; }
  .project { margin: 0 !important; padding: 16px 36px 0 !important; }
  .project h1 { font-size: 36px !important; line-height: 1.08 !important; white-space: nowrap; }
  .project header p { margin-top: 7px !important; font-size: 18px !important; line-height: 1.25 !important; color: #c3c8d2 !important; }
  .mark { position: fixed; top: 22px; right: 22px; width: 34px; }
`;

const browser = await chromium.launch({ channel: 'chrome' });
const open = (width, more) =>
  browser.newContext({ viewport: { width, height: (width * SIZE.height) / SIZE.width }, deviceScaleFactor: SIZE.width / width, colorScheme: 'dark', ...more });
const contexts = {
  home: await open(sizes.home),
  // Without motion, each dot picture stands at its best moment.
  project: await open(sizes.project, { reducedMotion: 'reduce' }),
};

async function shoot(path, name, css) {
  const page = await contexts[css === project ? 'project' : 'home'].newPage();
  if (css === home) await page.clock.install({ time: 0 });
  await page.goto(base + path);
  await page.addStyleTag({ content: shared + css });
  await page.evaluate(async (mark) => {
    if (mark) document.body.insertAdjacentHTML('beforeend', '<img class="mark" src="/favicon.svg" alt="">');
    await document.fonts.ready;
    // A long title gets a little smaller, so that it stays on one line.
    const title = document.querySelector('h1');
    const room = innerWidth - 2 * 36;
    const range = document.createRange();
    range.selectNodeContents(title);
    const { width } = range.getBoundingClientRect();
    if (width > room) title.style.setProperty('font-size', `${(parseFloat(getComputedStyle(title).fontSize) * room) / width}px`, 'important');
  }, css === project);
  await page.waitForTimeout(900);
  if (css === home) {
    // Stops at the exact moment, and lets the flag draw it.
    await page.clock.pauseAt(MOMENT);
    await page.clock.runFor(100);
  }
  const text = await page.locator('h1').innerText();
  const line = await page.locator('h1 + p').innerText();
  const picture = await page.screenshot();
  await writeFile(new URL(`${name}.png`, out), await sharp(picture).png({ palette: true, quality: 95, effort: 10 }).toBuffer());
  await page.close();
  return [name, `${text}: ${line}`];
}

await mkdir(out, { recursive: true });
const start = await contexts.project.newPage();
await start.goto(base);
const slugs = await start.locator('a[data-slug]').evaluateAll((all) => all.map((a) => a.dataset.slug));
const texts = [await shoot('/', 'home', home)];
for (const slug of slugs) texts.push(await shoot(`/projects/${slug}/`, slug, project));
// What the pictures say. A test compares it with the pages, so that no picture gets old without notice.
await writeFile(new URL('./share.json', import.meta.url), JSON.stringify(Object.fromEntries(texts), null, 2) + '\n');
await browser.close();
console.log(`Made ${texts.length} pictures.`);
