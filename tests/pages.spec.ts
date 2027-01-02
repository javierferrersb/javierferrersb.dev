import pictures from '../scripts/share.json' with { type: 'json' };
import type { Locator } from '@playwright/test';
import { work } from '../src/data/profile';
import { expect, openProject, projectsOf, test, tray } from './page';

/** They have a short page, without the technical part. */
const PLAYGROUND = ['rethinking-spains-government-website', 'season-colors'];

test('no page is wider than the screen, and each project has its own page', async ({ page }) => {
  const links = (await projectsOf(page)).map(({ path }) => path);
  expect(links.length).toBeGreaterThan(0);
  for (const path of ['/', ...links]) {
    expect((await page.goto(path))!.status(), path).toBe(200);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test('every project has its text inside the panel', async ({ page }) => {
  await openProject(page, 'dotworkout');
  for (const _ of await page.locator('a[data-slug]').all()) {
    const body = tray(page).locator('.tray-page:not([data-leaving])');
    await expect(body.locator('#tray-title')).toBeVisible();
    expect(await body.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
    await tray(page).locator('[data-next]').click();
  }
});

test('an unknown address shows the 404 picture and a way home', async ({ page }) => {
  expect((await page.goto('/nothing-here/'))!.status()).toBe(404);
  const ink = () =>
    page.locator('.lost').evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      return data.filter((value, i) => i % 4 === 3 && value > 200).length / (data.length / 4);
    });
  // Without the zero it is 0.054. With it, each system draws the edges of the dots a little differently.
  await expect.poll(ink).toBeGreaterThan(0.07);
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page).toHaveURL('/');
});

test('the end of the page shows the four small flags', async ({ page }) => {
  await page.goto('/');
  const flags = page.getByRole('group', { name: 'Colors of the page' });
  await expect(flags).toBeVisible();
  await expect(flags.getByRole('button')).toHaveCount(4);
  await expect(flags.locator('[data-flag="madrid"] .white')).toHaveCount(7);
  await expect(flags.locator('[data-flag="europe"] .yellow')).toHaveCount(12);
  await expect(flags.locator('[data-flag="madrid"] .red')).toHaveCSS('fill', 'rgb(200, 16, 46)');
});

test('each description fits on one line on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const notes = page.locator('a[data-slug] .row-note:visible');
  await expect(notes).toHaveCount(17);
  const long = await notes.evaluateAll((all) =>
    all.filter((note) => note.getBoundingClientRect().height > 1.9 * parseFloat(getComputedStyle(note).fontSize)).map((note) => note.textContent),
  );
  expect(long).toEqual([]);
});

test('the text of a job is below its title', async ({ page }) => {
  await page.goto('/');
  const jobs = page.locator('section', { has: page.getByRole('heading', { name: 'Work' }) }).locator('li');
  await expect(jobs).toHaveCount(3);
  const widths = await jobs.locator('.row-text').evaluateAll((all) => all.map((one) => one.clientWidth));
  expect(new Set(widths).size).toBe(1);
  for (const [name, words] of [['VRAIN', 'patented anonymous access system'], ['Izertis', 'life insurance web app by 40%']]) {
    const job = jobs.filter({ hasText: name });
    const text = job.locator('.row-text');
    await expect(text).toContainText(words);
    const title = (await job.locator('.row-note').boundingBox())!;
    const box = (await text.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(title.y + title.height);
    expect(Math.abs(box.x - title.x)).toBeLessThan(1);
    // Short lines without a subject
    expect(await text.innerText()).not.toMatch(/\bI\b/);
  }
});

test('a company shows each position there, the newest first', async ({ page }) => {
  await page.goto('/');
  const [newest] = work;
  const job = page.locator('.job').first();
  await expect(job.locator('.row-title')).toHaveText([newest.place]);
  await expect(job.locator('.row-note')).toHaveText(newest.positions.map(({ title }) => title));
  await expect(job.locator('.row-year')).toHaveText(newest.positions.map(({ dates }) => dates));
  for (const dates of await page.locator('.job .row-year').allInnerTexts()) expect(dates).toMatch(/^[A-Z][a-z]{2} 20\d\d – ([A-Z][a-z]{2} 20\d\d|Present)$/);
  if (page.viewportSize()!.width < 860) {
    // Every position has the same form, below the name of the company.
    for (const row of await page.locator('.job .row').all()) {
      const title = (await row.locator('.row-note').boundingBox())!;
      const date = (await row.locator('.row-year').boundingBox())!;
      expect(title.height).toBeLessThan(40);
      expect(Math.abs(date.x - title.x)).toBeLessThan(1);
      expect(date.y - title.y - title.height).toBeGreaterThanOrEqual(0);
      expect(date.y - title.y - title.height).toBeLessThan(8);
    }
    for (const job of await page.locator('.job').all()) {
      const name = (await job.locator('.row-title').boundingBox())!;
      expect((await job.locator('.row-note').first().boundingBox())!.y).toBeGreaterThanOrEqual(name.y + name.height);
    }
  } else {
    const rights = await page.locator('.job .row-year').evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().right)));
    expect(new Set(rights).size).toBe(1);
  }
  const [now, before] = await job.locator('.row-note').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
  expect(Math.abs(now.left - before.left)).toBeLessThan(1);
  expect(before.top).toBeGreaterThan(now.bottom);
});

test('one line joins all jobs, with a dot for each position and a blue one for the present', async ({ page }) => {
  await page.goto('/');
  const parts = await page.locator('.job .row').evaluateAll((rows) =>
    rows.map((row) => {
      const { top, left, height } = row.getBoundingClientRect();
      const [line, dot] = ['::before', '::after'].map((part) => getComputedStyle(row, part));
      const px = parseFloat;
      const from = top + px(line.top);
      const x = left + px(dot.left) + px(dot.width) / 2;
      const first = row.querySelector('.row-note')!.getBoundingClientRect();
      return {
        from,
        to: from + px(line.height),
        lineX: left + px(line.left) + px(line.marginLeft) + px(line.width) / 2,
        dot: top + px(dot.top) + px(dot.height) / 2,
        x,
        colour: dot.backgroundColor,
        text: first.top + px(getComputedStyle(row).lineHeight) / 2,
        end: top + height,
      };
    }),
  );
  expect(parts).toHaveLength(4);
  parts.forEach((part, i) => {
    expect(Math.abs(part.lineX - part.x)).toBeLessThan(0.6);
    expect(Math.abs(part.x - parts[0].x)).toBeLessThan(0.6);
    // The dot is at the height of the position.
    expect(Math.abs(part.dot - part.text)).toBeLessThan(2);
    if (i) expect(Math.abs(part.from - parts[i - 1].to)).toBeLessThan(1);
  });
  // It starts and ends in a dot.
  expect(Math.abs(parts[0].from - parts[0].dot)).toBeLessThan(1);
  expect(Math.abs(parts[3].to - parts[3].dot)).toBeLessThan(1);
  const [now, ...before] = parts.map(({ colour }) => colour);
  expect(new Set(before).size).toBe(1);
  expect(before).not.toContain(now);
});

/** The address, also in a coded form, for example with %40 or &#64;. */
const address = /mailto:\s*[^`$\s]|contact\s*(@|%40|&#|&commat|\\x40|\\u0040)|(@|%40|&#0*64;|&#x0*40;|&commat;)\s*javierferrersb/i;
test('the end of every page has three links on one line, and no email address that bots could collect', async ({ page }) => {
  const scripts = new Set<string>();
  page.on('response', (response) => {
    if (response.ok() && response.request().resourceType() === 'script') scripts.add(response.url());
  });
  for (const path of ['/', '/projects/hercules/']) {
    expect(await (await page.request.get(path)).text(), path).not.toMatch(address);
    await page.goto(path);
    const links = page.locator('footer a');
    await expect(links).toHaveText(['Email', 'GitHub', 'LinkedIn']);
    const tops = await links.evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    // The scripts ran, and the address is still not there.
    await page.waitForLoadState('networkidle');
    expect(await page.content(), path).not.toMatch(address);
  }
  expect(scripts.size).toBeGreaterThan(0);
  for (const script of scripts) expect(await (await page.request.get(script)).text(), script).not.toMatch(address);
});

const uses: Record<string, (link: Locator) => Promise<unknown>> = {
  'a mouse over it': (link) => link.hover(),
  'the focus of the keyboard': (link) => link.focus(),
  'a press': (link) => link.dispatchEvent('pointerdown'),
  // Only the script of the page sees this click, so that no mail app opens.
  'a click without a pointer': (link) =>
    link.evaluate((node: HTMLElement) => {
      node.addEventListener('click', (event) => event.preventDefault());
      node.click();
    }),
};
for (const [name, use] of Object.entries(uses)) {
  test(`the email link gets its address from ${name}`, async ({ page }) => {
    await page.goto('/projects/hercules/');
    await page.waitForLoadState('networkidle');
    const link = page.locator('footer').getByRole('link', { name: 'Email' });
    await expect(link).not.toHaveAttribute('href', /mailto/);
    await use(link);
    await expect(link).toHaveAttribute('href', 'mailto:contact@javierferrersb.dev');
  });
}

test('without scripts, there is no email link that does nothing', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('footer a:visible')).toHaveText(['GitHub', 'LinkedIn']);
  await context.close();
});

test('a computer shows the full descriptions', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto('/');
  await expect(page.getByText('Meeting preparation for consultants, built in six hours').first()).toBeVisible();
  await expect(page.locator('.row-note.short:visible')).toHaveCount(0);
});

test('without a mouse, an arrow shows which rows open', async ({ page }) => {
  await page.goto('/');
  const touch = await page.evaluate(() => matchMedia('(hover: none)').matches);
  await expect(page.locator('a.row .row-more:visible')).toHaveCount(touch ? 17 : 0);
  await expect(page.locator('.job .row-more')).toHaveCount(0);
});

test('the home page has no photo and no CV', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main img:visible, header img:visible')).toHaveCount(0);
  await expect(page.locator('a[href$=".pdf"]')).toHaveCount(0);
  await expect(page.getByText(/\bCV\b/)).toHaveCount(0);
});

const groups = {
  'basketball-shots': 'Group of 4',
  clientvision: 'Group project',
  'embedded-testing': 'Group of 3',
  freshquet: 'Group of 6',
  'llm-bug-detection': 'Group project',
  quizify: 'Group of 4',
};
test('the page of each project tells the group, and ends its text with the technologies', async ({ page }) => {
  const slugs = (await projectsOf(page)).map(({ slug }) => slug);
  expect(slugs).toEqual(expect.arrayContaining(Object.keys(groups)));
  for (const slug of slugs) {
    await page.goto(`/projects/${slug}/`);
    const line = page.locator('.meta span').filter({ visible: true });
    await expect(line, slug).toHaveCount(1);
    const group = groups[slug as keyof typeof groups];
    if (group) await expect(line, slug).toHaveText(new RegExp(` · ${group}$`));
    else await expect(line, slug).not.toContainText('Group');
    if (!PLAYGROUND.includes(slug)) await expect(page.locator('.prose > :last-child'), slug).toHaveText(/^Built with \S/);
  }
});

test('every project has technical details, each with a name and a text', async ({ page }) => {
  const slugs = (await projectsOf(page)).map(({ slug }) => slug).filter((slug) => !PLAYGROUND.includes(slug));
  for (const slug of slugs) {
    await page.goto(`/projects/${slug}/`);
    await expect(page.getByRole('heading', { name: 'Technical details', level: 2 }), slug).toBeVisible();
    // A date never has a month without its year.
    expect(await page.locator('.project header').innerText(), slug).not.toMatch(/[A-Z][a-z]{2} –/);
    const names = await page.locator('.details dt').allInnerTexts();
    const texts = await page.locator('.details dd').allInnerTexts();
    expect(names.length, slug).toBeGreaterThanOrEqual(3);
    expect(new Set(names).size, slug).toBe(names.length);
    expect(texts.length, slug).toBe(names.length);
    texts.forEach((text) => expect(text.length, slug).toBeGreaterThan(40));
  }
});

test('the site has its icon for tabs, older browsers and the home screen', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((all) =>
      Promise.all(
        all.map(async (link) => {
          const image = new Image();
          image.src = (link as HTMLLinkElement).href;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 64;
          const c = canvas.getContext('2d')!;
          c.drawImage(image, 0, 0, 64, 64);
          const { data } = c.getImageData(0, 0, 64, 64);
          const at = (x: number, y: number) => [...data.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
          // The blue in each quarter: top left, top right, bottom left, bottom right
          const dots = [0, 0, 0, 0];
          const xs: number[] = [];
          const ys: number[] = [];
          for (let y = 0; y < 64; y++)
            for (let x = 0; x < 64; x++) {
              const [r, , b, alpha] = at(x, y);
              if (alpha < 128 || b - r < 100) continue;
              dots[(y < 27 ? 0 : 2) + (x < 27 ? 0 : 1)]++;
              xs.push(x);
              ys.push(y);
            }
          // The large dot pulls the weight to its corner. So the icon looks centred when the middle of its edges
          // and the middle of its weight are equally far from the middle of the picture.
          const middle = (all: number[]) => {
            const edges = (Math.min(...all) + Math.max(...all)) / 2;
            const weight = all.reduce((sum, i) => sum + i, 0) / all.length;
            return ((edges + weight) / 2 + 0.5) / 64;
          };
          // The corner, the empty place between the four dots, and the large dot
          return { path: new URL(image.src).pathname, corner: at(0, 0)[3], between: at(27, 27), large: at(42, 42), dots, middle: [middle(xs), middle(ys)] };
        }),
      ),
    );
    expect(icons.map(({ path }) => path)).toEqual(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png']);
    for (const { path, corner, between, large, dots, middle } of icons) {
      const where = `${path}, ${colorScheme}`;
      // An iPhone rounds the corners itself, and would show empty ones in black. In a tab only the dots show.
      const home = path.startsWith('/apple');
      expect(corner, where).toBe(home ? 255 : 0);
      if (home) expect(between, where).toEqual([255, 255, 255, 255]);
      else expect(between[3], where).toBe(0);
      // The blue of the site. Only the SVG can follow the dark mode.
      const blue = path.endsWith('.svg') && colorScheme === 'dark' ? [126, 166, 255, 255] : [31, 92, 255, 255];
      large.forEach((value, i) => expect(Math.abs(value - blue[i]), where).toBeLessThan(12));
      // Four dots that grow: a small one, two of the same size, and a large one.
      const [first, second, third, last] = dots;
      expect(first, where).toBeGreaterThan(20);
      expect(second, where).toBeGreaterThan(first * 2);
      expect(Math.abs(second - third), where).toBeLessThan(second * 0.1);
      expect(last, where).toBeGreaterThan(second * 1.7);
      middle.forEach((value) => expect(Math.abs(value - 0.5), where).toBeLessThan(0.008));
    }
  }
});

test('the icon in the tab changes with the dark mode, without a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const link = page.locator('link[rel="icon"][type="image/svg+xml"]');
  await expect(link).toHaveAttribute('href', '/favicon.svg');
  for (const [colorScheme, blue] of [['dark', '#7ea6ff'], ['light', '#1f5cff']] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(link).toHaveAttribute('href', `/favicon-${colorScheme}.svg`);
    const [now, first] = await link.evaluate((el: HTMLLinkElement) =>
      Promise.all([el.href, '/favicon.svg'].map(async (path) => (await fetch(path)).text())),
    );
    expect(now).toContain(`fill="${blue}"`);
    // The same dots and the same blue as the icon that the page starts with
    expect(first).toContain(blue);
    expect(now.match(/<circle[^>]*>/g)).toEqual(first.match(/<circle[^>]*>/g));
  }
});

test('Android finds its icons, and can cut one into a circle', async ({ page }) => {
  await page.goto('/');
  const { name, icons } = await page.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href)).json();
    const icons = await Promise.all(
      (manifest.icons as { src: string; sizes: string; purpose?: string }[]).map(async ({ src, sizes, purpose }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const size = image.naturalWidth;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const c = canvas.getContext('2d')!;
        c.drawImage(image, 0, 0);
        const { data } = c.getImageData(0, 0, size, size);
        // How far the blue dots go from the middle. 1 is the side of the picture.
        let reach = 0;
        for (let i = 0; i < size * size; i++)
          if (data[i * 4 + 2] - data[i * 4] > 100 && data[i * 4 + 3] > 200) reach = Math.max(reach, Math.hypot((i % size) - size / 2, Math.floor(i / size) - size / 2) / (size / 2));
        return { sizes, real: `${size}x${image.naturalHeight}`, purpose, corner: [...data.slice(0, 4)], reach };
      }),
    );
    return { name: manifest.name, icons };
  });
  expect(name).toBe('Javier Ferrer');
  expect(icons.map(({ sizes }) => sizes)).toEqual(['192x192', '512x512', '512x512']);
  icons.forEach(({ sizes, real, reach }) => {
    expect(real).toBe(sizes);
    expect(reach).toBeGreaterThan(0.5);
    expect(reach).toBeLessThan(0.8);
  });
  // Android keeps only the middle 80% for sure, and needs a full background.
  const round = icons.find(({ purpose }) => purpose === 'maskable')!;
  expect(round.corner).toEqual([255, 255, 255, 255]);
});

test('every page has its own picture for shared links, with the text of today', async ({ page, request }) => {
  const texts: Record<string, string> = pictures;
  const slugs = (await projectsOf(page)).map(({ slug }) => slug);
  expect(Object.keys(texts).sort()).toEqual(['home', ...slugs].sort());
  for (const name of ['home', ...slugs]) {
    const path = name === 'home' ? '/' : `/projects/${name}/`;
    const html = await (await request.get(path)).text();
    const tag = (key: string) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];
    // Apps need the full address.
    expect(tag('og:image'), name).toMatch(new RegExp(`^https?://[^/]+/share/${name}\\.png$`));
    expect(tag('og:url'), name).toMatch(new RegExp(`^https?://[^/]+${path}$`));
    expect(tag('twitter:card'), name).toBe('summary_large_image');
    const picture = await (await request.get(new URL(tag('og:image')!).pathname)).body();
    expect([picture.readUInt32BE(16), picture.readUInt32BE(20)], name).toEqual([1200, 630]);
    // Larger ones do not show in every app.
    expect(picture.length, name).toBeLessThan(300_000);
    await page.goto(path);
    const [title, line] = [page.locator('h1'), page.locator('h1 + p')];
    // Without a match, run `npm run share`.
    expect(texts[name]).toBe(`${await title.textContent()}: ${await line.textContent()}`);
  }
});

test('search engines find every page at its official address', async ({ page, request }) => {
  const links = (await projectsOf(page)).map(({ path }) => path);
  const base = 'https://www.javierferrersb.dev';
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${base}/sitemap.xml`);
  const map = await (await request.get('/sitemap.xml')).text();
  expect([...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url)).toEqual(['/', ...links].map((path) => base + path));
  for (const path of ['/', ...links]) expect(await (await request.get(path)).text(), path).toContain(`<link rel="canonical" href="${base}${path}">`);
  const lost = await (await request.get('/nothing-here/')).text();
  expect(lost).toContain('<meta name="robots" content="noindex">');
  expect(lost).not.toContain('rel="canonical"');
});

test('the home page tells search engines who it is about', async ({ page }) => {
  const data = page.locator('script[type="application/ld+json"]');
  await page.goto('/projects/dotworkout/');
  await expect(data).toHaveCount(0);
  await page.goto('/');
  expect(JSON.parse((await data.textContent())!)).toMatchObject({
    '@type': 'Person',
    name: 'Javier Ferrer Sánchez-Barcaiztegui',
    url: 'https://www.javierferrersb.dev/',
    sameAs: ['https://github.com/javierferrersb', 'https://www.linkedin.com/in/javierfsb'],
  });
});

test('the season colors are in the playground: a short page with their links, video and screenshots', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#projects + .section h2')).toHaveText('Playground');
  const row = page.locator('#playground a.row[data-slug="season-colors"]');
  await expect(row.locator('.row-title')).toHaveText('Material You season colors');
  await row.click();
  await expect(page).toHaveURL('/projects/season-colors/');
  const project = page.locator('dialog.tray .project');
  await expect(project.locator('.prose p')).toHaveCount(1);
  await expect(project.getByRole('heading', { name: 'Technical details' })).toHaveCount(0);
  const links = await project.locator('.actions a').evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
  expect(links).toEqual(['https://season-colors.javierferrersb.dev/', 'https://github.com/javierferrersb/material-design-season-colors']);
  await expect(project.locator('.gallery .slide')).toHaveCount(4);
  const film = await project.locator('.gallery video').getAttribute('src');
  expect((await page.request.head(film!)).headers()['content-type']).toBe('video/mp4');
});

test('the website is the second project, and links to its code but not to itself', async ({ page }) => {
  await page.goto('/');
  const second = page.locator('a.row').nth(1);
  await expect(second.locator('.row-title')).toHaveText('Personal website');
  await expect(second.locator('.row-note')).toHaveText('The page you are on');
  await second.click();
  await expect(page).toHaveURL('/projects/website/');
  const project = page.locator('dialog.tray .project');
  await expect(project.getByRole('heading', { name: 'Personal website' })).toBeVisible();
  await expect(project.locator('a')).toHaveText(['Code']);
  await expect(project.getByRole('link', { name: 'Code' })).toHaveAttribute('href', 'https://github.com/javierferrersb/javierferrersb.dev');
});

test('Cornershot is the first project, with its links and its screenshots', async ({ page }) => {
  await page.goto('/');
  const row = page.locator('a.row').first();
  await expect(row.locator('.row-title')).toHaveText('Cornershot');
  await expect(row).toContainText('A fast screenshot tool for Windows');
  await row.click();
  const project = page.locator('dialog.tray .project');
  await expect(project.getByRole('heading', { name: 'Cornershot' })).toBeVisible();
  const links = await project.locator('.actions a').evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
  expect(links).toEqual([
    'https://apps.microsoft.com/detail/9nv6cb3b7097',
    'https://github.com/javierferrersb/cornershot/releases/latest',
    'https://github.com/javierferrersb/cornershot',
  ]);
  await expect(project.locator('.actions a').first()).toHaveText('Microsoft Store');
  await expect(project.locator('.gallery .slide')).toHaveCount(4);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the website has three sharp screenshots of its ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/projects/website/');
    await page.locator('.reel .thumb').first().click();
    const pictures = page.locator('.gallery .slide img');
    await expect(pictures).toHaveCount(3);
    for (const picture of await pictures.all()) {
      // The screenshots have two pixels for each point of a computer with a width of 1440.
      await expect(picture).toHaveAttribute('width', '2880');
      await picture.scrollIntoViewIfNeeded();
      await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      const brightness = await picture.evaluate((img: HTMLImageElement) => {
        const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!;
        pen.drawImage(img, 0, 0, 1, 1);
        const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
        return (red + green + blue) / 3;
      });
      if (colorScheme === 'light') expect(brightness).toBeGreaterThan(128);
      else expect(brightness).toBeLessThan(100);
    }
  });
}

test('links to other sites open in a new tab, and links in this site do not', async ({ page, request }) => {
  for (const path of ['/', ...(await projectsOf(page)).map((project) => project.path)]) {
    const html = await (await request.get(path)).text();
    const links = [...html.matchAll(/<a\s[^>]*>/g)].map(([link]) => link);
    const others = links.filter((link) => /href="https?:/.test(link));
    // GitHub and LinkedIn, at the top and at the end.
    expect(others.length, path).toBeGreaterThanOrEqual(4);
    for (const link of links) expect(link.includes('target="_blank"'), `${path}: ${link}`).toBe(others.includes(link));
  }
});

test('a link of an open project opens a new tab, and the project stays open', async ({ page, context }) => {
  // The test does not need the other sites themselves.
  await context.route(/^https:/, (route) => route.fulfill({ contentType: 'text/html', body: 'Another site' }));
  await openProject(page, 'trivia');
  const [tab] = await Promise.all([context.waitForEvent('page'), tray(page).getByRole('link', { name: 'Microsoft Store' }).click()]);
  await expect(tab).toHaveURL('https://apps.microsoft.com/detail/9pgp0k5fgxgz');
  await expect(tray(page)).toBeVisible();
  await expect(page).toHaveURL('/projects/trivia/');
});

test('the government website is first in the playground: a short page with its pictures, and without links', async ({ page }) => {
  await page.goto('/');
  const row = page.locator('#playground a.row').first();
  await expect(row.locator('.row-title')).toHaveText('Rethinking Spain’s government website');
  await page.goto('/projects/rethinking-spains-government-website/');
  await expect(page.locator('.prose')).toContainText('only a mockup, and it’s not connected to the Government of Spain');
  await expect(page.locator('.project .actions a')).toHaveCount(0);
  await expect(page.locator('.show .thumb')).toHaveCount(10);
  await expect(page.locator('.show .thumb').nth(1)).toHaveAccessibleName('Open: The new home page');
  // The comparison has two halves, so the row shows all of it. It crops the others.
  const fits = await page.locator('.show .thumb img').evaluateAll((all) => all.map((image) => getComputedStyle(image).objectFit));
  expect(fits).toEqual(['contain', ...Array(9).fill('cover')]);
});
