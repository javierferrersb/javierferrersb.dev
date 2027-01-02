import type { Page } from '@playwright/test';
import { drag, expect, gallery, middle, openGallery, openProject, still, tap, test, tray } from './page';

const current = '[data-thumb][aria-current]';

for (const slug of ['fluenttasks', 'dotworkout']) {
  test(`the arrows go through ${slug}`, async ({ page }) => {
    await openGallery(page, slug);
    const box = gallery(page);
    const last = (await box.locator('[data-thumb]').count()) - 1;
    const [back, next] = [box.locator('[data-step="-1"]'), box.locator('[data-step="1"]')];
    // One press more than there are pictures: it must stay on the last one, and stay open.
    for (let i = 1; i <= last + 1; i++) {
      await tap(page, next);
      await expect(box.locator(current)).toHaveAttribute('data-thumb', String(Math.min(i, last)));
    }
    for (let i = last - 1; i >= -1; i--) {
      await tap(page, back);
      await expect(box.locator(current)).toHaveAttribute('data-thumb', String(Math.max(i, 0)));
    }
    await expect(box).toBeVisible();
  });
}

test('the previews and the keys choose a picture', async ({ page }) => {
  await openGallery(page, 'fluenttasks');
  const box = gallery(page);
  await tap(page, box.locator('[data-thumb="2"]'));
  await expect(box.locator(current)).toHaveAttribute('data-thumb', '2');
  await page.keyboard.press('ArrowLeft');
  await expect(box.locator(current)).toHaveAttribute('data-thumb', '1');
});

test('the close button, Escape and a tap outside close only the gallery', async ({ page }) => {
  await openGallery(page, 'fluenttasks');
  const closed = async () => {
    await expect(gallery(page)).toHaveCount(0);
    await expect(tray(page)).toBeVisible();
    await still(page);
  };
  await tap(page, gallery(page).locator('[data-gallery-close]'));
  await closed();
  await page.locator('.reel-all').click();
  await still(page);
  await page.keyboard.press('Escape');
  await closed();
  await page.locator('.reel-all').click();
  await still(page);
  await page.touchscreen.tap(8, 8);
  await closed();
});

test('a swipe down closes the gallery, and a short one does not', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  await openGallery(page, 'fluenttasks');
  const from = await middle(gallery(page).locator('.slides'));
  await drag(page, from, { y: 40 });
  await still(page);
  await expect(gallery(page)).toBeVisible();
  await drag(page, from, { y: 150 });
  await expect(gallery(page)).toHaveCount(0);
  await expect(tray(page)).toBeVisible();
});

test('a swipe to the side changes the picture', async ({ page, browserName, viewport }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  await openGallery(page, 'fluenttasks');
  const { width, height } = viewport!;
  await drag(page, { x: width * 0.85, y: height / 2 }, { x: -width * 0.7 });
  await expect(gallery(page).locator(current)).toHaveAttribute('data-thumb', '1');
});

/** Opens a gallery and stops it in the middle of the opening, so that a slow computer has the same time for a swipe. */
async function halfOpen(page: Page, index = 0) {
  await openProject(page, 'fluenttasks');
  await page.evaluate((index) => {
    document.querySelectorAll<HTMLElement>('dialog.tray[open] .reel .thumb')[index].click();
    const gallery = document.querySelector('dialog.gallery[open]')!;
    gallery.getAnimations({ subtree: true }).forEach((animation) => {
      animation.pause();
      // Before the end of the shortest one, which would be gone after that.
      animation.currentTime = 150;
    });
  }, index);
}
const goOn = (page: Page) =>
  page.evaluate(() => document.querySelector('dialog.gallery[open]')?.getAnimations({ subtree: true }).forEach((animation) => animation.play()));

for (const [way, from, to] of [['left', 0, 1], ['right', 1, 0]] as const)
  test(`a swipe to the ${way} while the picture opens takes it along`, async ({ page, browserName, viewport }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
    await halfOpen(page, from);
    const { height } = viewport!;
    const width = await gallery(page).locator('.slides').evaluate((slides) => slides.clientWidth);
    const side = from - to;
    const flyer = page.locator('.flyer');
    const before = (await flyer.boundingBox())!;
    await drag(page, { x: width * (0.5 - 0.35 * side), y: height / 2 }, { x: width * 0.7 * side });
    await expect(gallery(page).locator(current)).toHaveAttribute('data-thumb', String(to));
    // It leaves the screen with its slide, and does not stay over the next one.
    await expect.poll(async () => Math.abs((await flyer.boundingBox())!.x - before.x - width * side)).toBeLessThan(1);
    await goOn(page);
    await still(page);
    await expect(flyer).toHaveCount(0);
    await expect(gallery(page).locator('.slide img').nth(to)).toBeInViewport({ ratio: 0.9 });
    // It closes from the picture that shows now, and all previews are back.
    await page.keyboard.press('Escape');
    await expect(gallery(page)).toHaveCount(0);
    await expect(tray(page).locator('.reel .thumb').first()).toBeVisible();
  });

test('a swipe down while the picture opens moves it, and closes the gallery', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  await halfOpen(page);
  const from = await middle(gallery(page).locator('.slides'));
  const lowest = () =>
    page.evaluate(() => {
      const flyer = document.querySelector('.flyer')!;
      const top = flyer.getBoundingClientRect().top;
      const seen = window as unknown as { low: number };
      seen.low = 0;
      const look = () => {
        if (!flyer.isConnected) return;
        seen.low = Math.max(seen.low, flyer.getBoundingClientRect().top - top);
        requestAnimationFrame(look);
      };
      look();
    });
  await lowest();
  // A short one lets it go back and open.
  await drag(page, from, { y: 60 });
  expect(await page.evaluate(() => (window as unknown as { low: number }).low)).toBeGreaterThan(25);
  await goOn(page);
  await still(page);
  await expect(gallery(page).locator('.slide img').first()).toBeInViewport({ ratio: 0.9 });
  await page.keyboard.press('Escape');
  await expect(gallery(page)).toHaveCount(0);
  await still(page);

  await halfOpen(page);
  await drag(page, from, { y: 150 });
  await expect(gallery(page)).toHaveCount(0);
  await expect(page.locator('.flyer')).toHaveCount(0);
  await expect(tray(page).locator('.reel .thumb').first()).toBeVisible();
});

for (const slug of ['fluenttasks', 'quizify'])
  test(`the previews of ${slug} land in their own shape`, async ({ page }) => {
    await openGallery(page, slug);
    const shapes = (previews: string) =>
      page.locator(previews).evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ width, height }) => width / height));
    const home = await shapes('dialog.tray .reel .thumb');
    const row = await shapes('dialog.gallery[open] [data-thumb]');
    expect(row).toHaveLength(home.length);
    row.forEach((shape) => expect(shape).toBeCloseTo(home[0], 1));
  });

test('the previews that do not fit are a number on the last one, and the text stays on one line', async ({ page }) => {
  await openProject(page, 'quizify');
  const reel = tray(page).locator('.reel');
  const previews = reel.locator('.thumb');
  const all = await previews.count();
  const shown = await previews.filter({ visible: true }).count();
  expect(shown).toBeGreaterThan(0);
  const more = reel.locator('.more').filter({ visible: true });
  await expect(more).toHaveText(shown < all ? [`+${all - shown}`] : []);
  const text = reel.getByText('Gallery', { exact: true });
  expect(await text.evaluate((element) => element.getClientRects().length && element.getBoundingClientRect().height)).toBeLessThan(30);
  expect(await reel.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
  // The hidden ones are in the gallery.
  await reel.locator('.reel-all').click();
  await still(page);
  await expect(gallery(page).locator('[data-thumb]').filter({ visible: true })).toHaveCount(all);
});

test('the picture is sharp while it opens', async ({ page }) => {
  await openProject(page, 'fluenttasks');
  // The large pictures are prepared a moment after the project is there.
  await page.waitForTimeout(2000);
  const { copy, needed } = await page.evaluate(() => {
    document.querySelector<HTMLElement>('dialog.tray[open] .reel-all')!.click();
    const flyer = document.querySelector<HTMLElement>('.flyer')!;
    const own = Number(document.querySelector('dialog.gallery[open] .slide img')!.getAttribute('width'));
    return {
      copy: flyer.querySelector('canvas')?.width ?? 0,
      needed: Math.min(own, Math.floor(parseFloat(flyer.style.width) * devicePixelRatio)),
    };
  });
  expect(copy).toBeGreaterThanOrEqual(needed);
});

test('a press on a picture makes it large, and the next press or Escape puts it back', async ({ page }) => {
  await openGallery(page, 'fluenttasks');
  const picture = gallery(page).locator('.slide img').first();
  const large = gallery(page).locator('.zoom img');
  const { width } = (await picture.boundingBox())!;
  const size = async () => (await large.boundingBox())!.width / width;
  await tap(page, picture);
  await expect.poll(size).toBeGreaterThan(1.95);
  await page.touchscreen.tap(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2);
  await expect(large).toHaveCount(0);
  await expect(picture).toBeVisible();
  // With the keys: the arrows move the large picture, and do not go to the next one.
  await gallery(page).locator('.slides').focus();
  await page.keyboard.press('Enter');
  await expect.poll(size).toBeGreaterThan(1.95);
  const before = (await large.boundingBox())!.x;
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await large.boundingBox())!.x).toBeLessThan(before - 40);
  await page.keyboard.press('Escape');
  await expect(large).toHaveCount(0);
  await expect(gallery(page)).toBeVisible();
  await expect(gallery(page).locator(current)).toHaveAttribute('data-thumb', '0');
});

for (const [name, where] of [['a double click on a preview', 'preview'], ['a click in the middle of the screen', 'middle']] as const)
  test(`${name} makes the picture large while it still opens`, async ({ page, viewport }) => {
    await openProject(page, 'fluenttasks');
    const preview = tray(page).locator('.reel .thumb').first();
    // On a phone on its side, they are below the text.
    await preview.scrollIntoViewIfNeeded();
    const from = await middle(preview);
    const to = where === 'preview' ? from : { x: viewport!.width / 2, y: viewport!.height / 2 };
    await page.mouse.click(from.x, from.y);
    await page.mouse.click(to.x, to.y);
    // At once: the row of previews still flies.
    const flying = await page.evaluate(() => document.querySelectorAll('.zoom').length && document.getAnimations().length);
    expect(flying).toBeGreaterThan(0);
    const picture = gallery(page).locator('.slides .slide img').first();
    const large = gallery(page).locator('.zoom img');
    const { width } = (await picture.boundingBox())!;
    await expect.poll(async () => (await large.boundingBox())!.width / width).toBeGreaterThan(1.95);
    await still(page);
    await expect(page.locator('.flyer')).toHaveCount(0);
    // Only the large one shows, and then only the one in the gallery.
    await expect(picture).toBeHidden();
    await page.mouse.click(viewport!.width / 2, viewport!.height / 2);
    await expect(large).toHaveCount(0);
    await expect(picture).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(gallery(page)).toHaveCount(0);
    await still(page);
    await expect(preview).toBeVisible();
  });

test('a click outside the picture while it still opens closes the gallery', async ({ page }) => {
  await openProject(page, 'fluenttasks');
  const preview = tray(page).locator('.reel .thumb').first();
  await preview.scrollIntoViewIfNeeded();
  const from = await middle(preview);
  await page.mouse.click(from.x, from.y);
  await page.mouse.click(4, 4);
  // At once: the zoom would be there already, and the picture would still open.
  await expect(page.locator('.zoom')).toHaveCount(0, { timeout: 1 });
  await expect(gallery(page)).toHaveCount(0);
  await still(page);
  await expect(page.locator('.flyer')).toHaveCount(0);
  await expect(preview).toBeVisible();
  // It opens again as usual.
  await page.mouse.click(from.x, from.y);
  await still(page);
  await expect(gallery(page).locator('.slides .slide img').first()).toBeVisible();
});

test('while the picture still zooms out, a click counts for what is below it', async ({ page, viewport }) => {
  await openGallery(page, 'fluenttasks');
  const picture = gallery(page).locator('.slides .slide img').first();
  const center = await middle(picture);
  const next = await middle(gallery(page).locator('[data-step="1"]'));
  const large = gallery(page).locator('.zoom');
  const zoomIn = async () => {
    await page.mouse.click(center.x, center.y);
    await page.waitForTimeout(700);
  };
  // On the picture: it gets large again.
  await zoomIn();
  await page.mouse.click(center.x, center.y);
  await page.mouse.click(center.x, center.y);
  await page.waitForTimeout(700);
  await expect(large).toHaveCount(1);
  await expect(large).not.toHaveClass(/leaving/);
  // On a button: it does its work.
  await page.mouse.click(next.x, next.y);
  await page.mouse.click(next.x, next.y);
  await expect(gallery(page).locator(current)).toHaveAttribute('data-thumb', '1');
  await expect(large).toHaveCount(0);
  await page.keyboard.press('ArrowLeft');
  await still(page);
  // Outside: it leaves the gallery.
  await zoomIn();
  await page.mouse.click(viewport!.width / 2, 6);
  await page.mouse.click(viewport!.width / 2, 6);
  await expect(gallery(page)).toHaveCount(0);
  await expect(tray(page)).toBeVisible();
});

test('the large picture follows the mouse to its edges', async ({ page, isMobile, viewport }) => {
  test.skip(isMobile, 'A phone has no mouse');
  await openGallery(page, 'fluenttasks');
  const large = gallery(page).locator('.zoom img');
  await gallery(page).locator('.slide img').first().click();
  const { width, height } = viewport!;
  await page.mouse.move(4, 4);
  // With a tenth of the height as free space around it.
  await expect.poll(async () => Math.round((await large.boundingBox())!.x)).toBe(90);
  await expect.poll(async () => Math.round((await large.boundingBox())!.y)).toBe(90);
  await page.mouse.move(width - 4, height - 4);
  // The gallery ends where the scroll bar of the page starts.
  const end = await gallery(page).evaluate((element) => element.clientWidth);
  const right = async () => (await large.boundingBox())!.x + (await large.boundingBox())!.width;
  await expect.poll(async () => Math.round(await right())).toBe(end - 90);
});

test('a finger moves the large picture, and does not close the gallery', async ({ page, browserName, viewport }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  // On an iPhone with the bars of Safari, the large picture is almost exactly as high as the screen.
  if (viewport!.width < 560) await page.setViewportSize((viewport = { width: 393, height: 660 }));
  await openGallery(page, 'fluenttasks');
  const large = gallery(page).locator('.zoom img');
  await tap(page, gallery(page).locator('.slide img').first());
  await page.waitForTimeout(900);
  const place = async () => (await large.boundingBox())!;
  const before = await place();
  const from = { x: viewport!.width / 2, y: viewport!.height / 2 };
  await drag(page, from, { x: -80 });
  await expect.poll(async () => (await place()).x - before.x).toBeLessThan(-55);
  await drag(page, from, { y: 160 });
  await page.waitForTimeout(400);
  await expect(gallery(page)).toBeVisible();
  await expect(large).toBeVisible();
  // At its edge it stops, with some free space next to it.
  for (let i = 0; i < 4; i++) await drag(page, { x: viewport!.width * 0.2, y: from.y }, { x: viewport!.width * 0.7 });
  await page.waitForTimeout(700);
  const space = (await place()).x;
  expect(space).toBeGreaterThanOrEqual(35);
  expect(space).toBeLessThanOrEqual(96);
  // Also above it, on a screen that is almost exactly as high as the picture.
  for (let i = 0; i < 4; i++) await drag(page, { x: from.x, y: viewport!.height * 0.2 }, { y: viewport!.height * 0.7 });
  await page.waitForTimeout(700);
  expect((await place()).y).toBeGreaterThanOrEqual(35);
});

test('the point that you press stays in its place while the picture gets large', async ({ page }) => {
  await openGallery(page, 'fluenttasks');
  const box = (await gallery(page).locator('.slide img').first().boundingBox())!;
  const x = box.x + box.width * 0.4;
  await page.touchscreen.tap(x, box.y + box.height * 0.4);
  await page.waitForTimeout(900);
  const large = (await gallery(page).locator('.zoom img').boundingBox())!;
  expect((x - large.x) / large.width).toBeCloseTo(0.4, 2);
});

test('the zoom ends when the phone turns, and the back button closes everything', async ({ page, viewport }) => {
  await openGallery(page, 'fluenttasks');
  const picture = gallery(page).locator('.slide img').first();
  const large = page.locator('.zoom');
  await tap(page, picture);
  await expect(large).toHaveCount(1);
  await page.setViewportSize({ width: viewport!.height, height: viewport!.width });
  await expect(large).toHaveCount(0);
  await expect(picture).toBeVisible();
  await tap(page, picture);
  await expect(large).toHaveCount(1);
  await page.goBack();
  await expect(tray(page)).toBeHidden();
  await expect(large).toHaveCount(0);
});

test('a video has no zoom', async ({ page }) => {
  await openGallery(page, 'dotworkout');
  await gallery(page).locator('.slides').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await expect(page.locator('.zoom')).toHaveCount(0);
  await expect(gallery(page)).toBeVisible();
});

test('without motion, the zoom is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGallery(page, 'fluenttasks');
  const size = await page.evaluate(async () => {
    const picture = document.querySelector<HTMLElement>('dialog.gallery[open] .slide img')!;
    const { width } = picture.getBoundingClientRect();
    picture.click();
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    return document.querySelector('.zoom img')!.getBoundingClientRect().width / width;
  });
  expect(size).toBeGreaterThan(1.95);
});

for (const [name, y] of [['a pull closes the gallery', 150], ['a short pull does not close the gallery', 40]] as const)
  test(`while the picture still zooms out, ${name}`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
    await openGallery(page, 'fluenttasks');
    const from = await middle(gallery(page).locator('.slides'));
    await tap(page, gallery(page).locator('.slide img').first());
    await page.waitForTimeout(900);
    // Tells if the finger really came before the end of the movement.
    await page.evaluate(() => {
      const early = (event: Event) => (document.body.dataset.early = String(!!(event.target as Element).closest('.zoom.leaving')));
      addEventListener('touchstart', early, true);
    });
    await page.touchscreen.tap(from.x, from.y);
    await drag(page, from, { y });
    await expect(page.locator('body')).toHaveAttribute('data-early', 'true');
    await expect(page.locator('.zoom')).toHaveCount(0);
    await still(page);
    await expect(gallery(page)).toHaveCount(y > 100 ? 0 : 1);
    await expect(tray(page)).toBeVisible();
    if (y < 100) await expect(gallery(page).locator('.slide img').first()).toBeVisible();
  });

for (const flick of [false, true])
  test(`at its edge, the large picture bounces after ${flick ? 'a flick' : 'a slow pull'}`, async ({ page, browserName, viewport }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
    await openGallery(page, 'fluenttasks');
    const box = (await gallery(page).locator('.slide img').first().boundingBox())!;
    // Near its left side, so that this edge is close.
    await page.touchscreen.tap(box.x + box.width * (flick ? 0.2 : 0.1), box.y + box.height / 2);
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      const places: number[] = [];
      Object.assign(window, { places });
      const look = () => {
        places.push(document.querySelector('.zoom img')!.getBoundingClientRect().left);
        requestAnimationFrame(look);
      };
      look();
    });
    const by = flick ? 160 : viewport!.width * 0.6;
    await drag(page, { x: viewport!.width * 0.2, y: viewport!.height / 2 }, { x: by }, flick);
    await page.waitForTimeout(1200);
    const places = await page.evaluate(() => (window as unknown as { places: number[] }).places);
    const end = places.at(-1)!;
    const furthest = Math.max(...places);
    // It rests with its usual space, a tenth of the shorter side, after it went a little past that, but not as far as the finger.
    const space = Math.min(96, Math.max(36, Math.min(viewport!.width, viewport!.height) / 10));
    expect(Math.abs(end - space)).toBeLessThan(1);
    expect(furthest - end).toBeGreaterThan(8);
    expect(furthest - places[0]).toBeLessThan(by + (flick ? 400 : 0));
    // Only one way back, without a second bounce.
    const back = places.slice(places.lastIndexOf(furthest));
    back.slice(1).forEach((place, i) => expect(place).toBeLessThanOrEqual(back[i] + 0.1));
  });

for (const slug of ['dotworkout', 'season-colors'])
  test(`the video of ${slug} fills its frame, without empty bands`, async ({ page }) => {
    await openGallery(page, slug);
    const film = page.locator('.gallery .film');
    await expect(film).toBeVisible();
    const [box, shape] = await film.evaluate((el) => {
      const video = el.querySelector('video')!;
      return [(el as HTMLElement).offsetWidth / (el as HTMLElement).offsetHeight, video.width / video.height];
    });
    expect(Math.abs(box / shape - 1)).toBeLessThan(0.01);
  });

const films = (page: Page) =>
  page.evaluate(() => {
    const [loop, film] = ['.tray .show video', '.gallery .film video'].map((name) => document.querySelector<HTMLVideoElement>(name)!);
    return { loop: !loop.paused, film: !film.paused };
  });

test('the playground shows its pictures large, in a row that goes on at the side', async ({ page, isMobile }) => {
  await openProject(page, 'season-colors');
  const row = tray(page).locator('.show-row');
  const pictures = row.locator('.thumb');
  await expect(pictures).toHaveCount(4);
  await expect(row.locator('img').first()).toBeVisible();
  const [first, second] = [(await pictures.nth(0).boundingBox())!, (await pictures.nth(1).boundingBox())!];
  const box = (await row.boundingBox())!;
  expect(first.height).toBeGreaterThanOrEqual(200);
  // The row cuts off what is outside it, so a picture that gets 5% larger and 3 pixels higher needs this space.
  const zoom = first.height * 0.025 + 3;
  for (const space of [first.y - box.y, box.y + box.height - first.y - first.height, first.x - box.x]) expect(space).toBeGreaterThanOrEqual(zoom);
  // The whole first picture, and a part of the next one.
  expect(first.x).toBeGreaterThanOrEqual(box.x);
  expect(first.x + first.width).toBeLessThan(box.x + box.width);
  expect(second.x).toBeLessThan(box.x + box.width - 40);
  // Only the row goes sideways, and not the text around it.
  expect(await tray(page).locator('[data-content]').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);

  const next = row.locator('[data-scroll="1"]');
  if (isMobile) return expect(next).toBeHidden();
  await next.click();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  await expect(row.locator('[data-scroll="-1"]')).toBeVisible();
});

test('the time of the film in the gallery does not move before the film plays', async ({ page }) => {
  await openProject(page, 'season-colors');
  const first = tray(page).locator('.show .thumb').first();
  await first.scrollIntoViewIfNeeded();
  // The small one is not at its start, so there is a place to go on from.
  await expect.poll(() => first.locator('video').evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0.5);
  const film = page.locator('.gallery .film video');
  await film.first().evaluate((el: HTMLVideoElement) => {
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
    for (const name of ['seeking', 'playing']) el.addEventListener(name, () => seen.push(name));
  });
  await first.click();
  const time = () => gallery(page).locator('.film video').evaluate((el: HTMLVideoElement) => el.currentTime);
  await expect.poll(time).toBeGreaterThan(0.3);
  const before = await time();
  await expect.poll(time).toBeGreaterThan(before + 0.5);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen[0])).toBe('playing');
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).not.toContain('seeking');
});

test('the film of the playground plays by itself, goes on in the gallery, and then in the row again', async ({ page }) => {
  await openProject(page, 'season-colors');
  const first = tray(page).locator('.show .thumb').first();
  await first.scrollIntoViewIfNeeded();
  await expect.poll(() => films(page)).toEqual({ loop: true, film: false });
  await expect(first.locator('svg')).toBeHidden();
  await first.click();
  await expect.poll(() => films(page)).toEqual({ loop: false, film: true });
  await page.keyboard.press('Escape');
  await expect(gallery(page)).toHaveCount(0);
  await expect.poll(() => films(page)).toEqual({ loop: true, film: false });
  await expect(first).toBeVisible();
});

test('the film of the playground waits for a press if someone does not want motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openProject(page, 'season-colors');
  const first = tray(page).locator('.show .thumb').first();
  await first.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  expect((await films(page)).loop).toBe(false);
  await expect(first.locator('svg')).toBeVisible();
});

test('a picture of the playground goes back to its place in the row, also after a change in the gallery', async ({ page }) => {
  await openGallery(page, 'season-colors');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(gallery(page).locator(current)).toHaveAttribute('data-thumb', '3');
  await page.keyboard.press('Escape');
  await expect(gallery(page)).toHaveCount(0);
  // The row shows the picture that was open last.
  await expect(tray(page).locator('.show .thumb').nth(3)).toBeInViewport({ ratio: 0.9 });
  for (const picture of await tray(page).locator('.show .thumb').all()) await expect(picture).toHaveCSS('visibility', 'visible');
});

for (const during of [false, true])
  test(`a swipe down ${during ? 'during the opening ' : ''}sends the picture of the playground back to its place`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
    await openProject(page, 'season-colors');
    await page.evaluate((during) => {
      const button = document.querySelector<HTMLElement>('.tray .show .thumb')!;
      button.click();
      const gallery = document.querySelector<HTMLElement>('dialog.gallery[open]')!;
      if (during)
        gallery.getAnimations({ subtree: true }).forEach((animation) => {
          animation.pause();
          animation.currentTime = 150;
        });
      // At the start of the way home, it looks at the first and the last place of the picture.
      new MutationObserver(() => {
        if (gallery.dataset.flying !== 'home') return;
        const flyer = gallery.querySelector('.flyer')!;
        const all = gallery.querySelector('.sky')!.getAnimations({ subtree: true });
        const at = (end: boolean) => {
          all.forEach((animation) => (animation.currentTime = end ? Number(animation.effect!.getComputedTiming().endTime) : 0));
          const { x, y, width, height } = flyer.getBoundingClientRect();
          return { place: [x, y, width, height], opacity: getComputedStyle(flyer).opacity };
        };
        const last = at(true);
        const { x, y, width, height } = button.getBoundingClientRect();
        Object.assign(window, { seen: { last, first: at(false), home: [x, y, width, height] } });
      }).observe(gallery, { attributes: true, attributeFilter: ['data-flying'] });
    }, during);
    if (!during) await still(page);
    const box = (await gallery(page).locator('.film').boundingBox())!;
    await drag(page, await middle(gallery(page).locator('.slides')), { y: 150 });
    await expect(gallery(page)).toHaveCount(0);
    type Look = { place: number[]; opacity: string };
    const { first, last, home } = await page.evaluate(() => (window as unknown as { seen: { first: Look; last: Look; home: number[] } }).seen);
    // It starts where the finger left it, and it does not fade on its way.
    if (!during) expect(first.place[1]).toBeGreaterThan(box.y + 80);
    expect(last.opacity).toBe('1');
    last.place.forEach((value, i) => expect(Math.abs(value - home[i])).toBeLessThan(1));
    await expect(page.locator('.flyer')).toHaveCount(0);
    await expect(tray(page).locator('.show .thumb').first()).toBeVisible();
  });

/** How far each picture of the playground is from the place where the row stops. */
const stops = (page: Page) =>
  tray(page).locator('.show-row').evaluate((row: HTMLElement) => {
    const side = parseFloat(getComputedStyle(row).paddingLeft);
    return [...row.querySelectorAll<HTMLElement>('.thumb')].map((picture) => Math.round(picture.offsetLeft - row.offsetLeft - side - row.scrollLeft));
  });

test('the row of the playground stops at a picture after a swipe that ends near one', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  await openProject(page, 'season-colors');
  const first = tray(page).locator('.show .thumb').first();
  await first.scrollIntoViewIfNeeded();
  const way = (await stops(page))[1];
  const from = await middle(first);
  // The finger stops some pixels before the second picture. The first ones of a swipe do not count.
  await drag(page, { x: from.x + 60, y: from.y }, { x: -(way - 10) });
  await expect.poll(async () => Math.abs((await stops(page))[1])).toBeLessThanOrEqual(1);
});

test('the arrows of the playground stop at each picture, and the zoom under the mouse does not move the row', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no arrows');
  await openProject(page, 'season-colors');
  const row = tray(page).locator('.show-row');
  await row.locator('[data-scroll="1"]').click();
  await still(page);
  expect(Math.abs((await stops(page))[1])).toBeLessThanOrEqual(1);
  const place = () => row.evaluate((el) => el.scrollLeft);
  const before = await place();
  await row.locator('.thumb').nth(1).hover({ position: { x: 60, y: 60 } });
  await page.waitForTimeout(600);
  expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1);
  // To the end, and then back to the first one. Each press goes one picture on.
  for (let i = 0; i < 4 && (await row.getAttribute('data-after')) !== null; i++) {
    await row.locator('[data-scroll="1"]').click();
    await still(page);
  }
  await expect(row).not.toHaveAttribute('data-after');
  for (let i = 0; i < 4 && (await row.getAttribute('data-before')) !== null; i++) {
    await row.locator('[data-scroll="-1"]').click();
    await still(page);
  }
  expect((await stops(page))[0]).toBe(0);
});

test('the whole picture of the playground opens from its place and closes to it, without a jump or a stretch', async ({ page }) => {
  await openProject(page, 'rethinking-spains-government-website');
  const button = tray(page).locator('.show .whole');
  await button.scrollIntoViewIfNeeded();
  await expect.poll(() => button.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  /** Presses something, and finds the flying picture at the start or at the end of its way. */
  const fly = (press: string, end: boolean) =>
    page.evaluate(
      ({ press, end }) => {
        document.querySelector<HTMLElement>(press)!.click();
        const sky = document.querySelector('.sky')!;
        const all = sky.getAnimations({ subtree: true });
        all.forEach((animation) => {
          animation.pause();
          animation.currentTime = end ? Number(animation.effect!.getComputedTiming().endTime) : 0;
        });
        const { x, y, width, height } = sky.querySelector('.flyer > *')!.getBoundingClientRect();
        all.forEach((animation) => animation.play());
        return [x, y, width, height];
      },
      { press, end },
    );
  // What the preview shows: all of the picture, in the middle of the frame.
  const home = await button.evaluate((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const img = el.querySelector('img')!;
    const shape = Number(img.getAttribute('width')) / Number(img.getAttribute('height'));
    const [w, h] = [Math.min(width, height * shape), Math.min(height, width / shape)];
    return [x + (width - w) / 2, y + (height - h) / 2, w, h];
  });
  const first = await fly('.tray .show .whole', false);
  first.forEach((value, i) => expect(Math.abs(value - home[i])).toBeLessThan(2));
  await still(page);
  const last = await fly('.gallery[open] [data-gallery-close]', true);
  last.forEach((value, i) => expect(Math.abs(value - home[i])).toBeLessThan(2));
  await expect(gallery(page)).toHaveCount(0);
});

for (const slug of ['season-colors', 'fluenttasks'])
  test(`a long press on a preview of ${slug} does not lift a copy of it`, async ({ page }) => {
    await openProject(page, slug);
    const parts = tray(page).locator('.thumb :is(img, video)');
    expect(await parts.count()).toBeGreaterThan(1);
    for (const part of await parts.all()) {
      await expect(part).toHaveCSS('pointer-events', 'none');
      await expect(part).toHaveCSS('-webkit-user-drag', 'none');
    }
  });

test('many previews keep their size in the gallery, and the row follows the current one', async ({ page, browserName, viewport }) => {
  await openGallery(page, 'rethinking-spains-government-website');
  const row = gallery(page).locator('.thumbs');
  const previews = row.locator('.thumb');
  await expect(previews).toHaveCount(10);
  const last = previews.last();
  const scrolls = viewport!.width < 700;
  const size = scrolls ? [60, 40] : [72, 48];
  for (const preview of await previews.all()) expect(await preview.evaluate((el: HTMLElement) => [el.offsetWidth, el.offsetHeight])).toEqual(size);
  if (scrolls) await expect(last).not.toBeInViewport();
  // Each picture brings its preview into view.
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
  await expect(gallery(page).locator(current)).toHaveAttribute('data-thumb', '9');
  await expect(last).toBeInViewport({ ratio: 1 });
  if (!scrolls) return;
  // It stops between the arrows, and is not below one.
  const next = (await gallery(page).locator('[data-step="1"]').boundingBox())!;
  await expect.poll(async () => (await last.boundingBox())!.x + 60).toBeLessThanOrEqual(next.x);
  if (browserName !== 'chromium') return;
  // A finger moves only the row, and the picture stays.
  const before = await row.evaluate((el) => el.scrollLeft);
  await drag(page, await middle(row), { x: 120 });
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeLessThan(before - 60);
  await expect(gallery(page).locator(current)).toHaveAttribute('data-thumb', '9');
});

for (const slug of ['dotworkout', 'season-colors'])
  test(`the video of ${slug} starts again at its end`, async ({ page }) => {
    await openGallery(page, slug);
    const video = gallery(page).locator('.film video');
    const play = gallery(page).locator('[data-play]');
    if (await play.isVisible()) await play.click().catch(() => {});
    await expect.poll(() => video.evaluate((el: HTMLVideoElement) => !el.paused && el.currentTime > 0)).toBe(true);
    await video.evaluate((el: HTMLVideoElement) => (el.currentTime = el.duration - 0.4));
    // Back near the start, and it still plays without the large button.
    const again = () => video.evaluate((el: HTMLVideoElement) => !el.paused && el.currentTime > 0 && el.currentTime < el.duration / 2);
    await expect.poll(again).toBe(true);
    await expect(play).toBeHidden();
    // The loop of the browser freezes on an iPhone, so the page has its own.
    await expect(video).toHaveJSProperty('loop', false);
    // It also starts again if it reached its end.
    await video.evaluate((el: HTMLVideoElement) => {
      el.ontimeupdate = null;
      el.currentTime = el.duration - 0.4;
    });
    await expect.poll(again).toBe(true);
    // Someone who stopped it near the end finds it there.
    await video.evaluate((el: HTMLVideoElement) => {
      el.pause();
      el.currentTime = el.duration - 0.15;
    });
    await page.waitForTimeout(500);
    expect(await video.evaluate((el: HTMLVideoElement) => el.paused && el.duration - el.currentTime < 0.3)).toBe(true);
  });

test('the picture is as sharp on its way as at the end: one pixel for each pixel of the screen', async ({ page }) => {
  await openProject(page, 'quizify');
  const preview = tray(page).locator('.reel .thumb').nth(1);
  await preview.scrollIntoViewIfNeeded();
  // The pictures get ready when a mouse or a finger comes.
  await preview.dispatchEvent('pointerover');
  const source = tray(page).locator('.gallery .slide img').nth(1);
  await expect.poll(() => source.evaluate((img: HTMLImageElement) => img.decoding)).toBe('sync');
  await page.waitForTimeout(150);
  const [size, edges] = await preview.evaluate((el: HTMLElement) => {
    el.click();
    const flyer = document.querySelector<HTMLElement>('.flyer')!;
    const canvas = flyer.querySelector('canvas')!;
    flyer.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
    const { x, y, width, height } = flyer.getBoundingClientRect();
    return [
      [canvas.width - width * devicePixelRatio, canvas.height - height * devicePixelRatio],
      [x, y].map((value) => value * devicePixelRatio - Math.round(value * devicePixelRatio)),
    ];
  });
  for (const off of [...size, ...edges]) expect(Math.abs(off)).toBeLessThan(0.05);
});

test('the previews fly down with the pressed one selected', async ({ page }) => {
  await openProject(page, 'quizify');
  const preview = tray(page).locator('.reel .thumb').nth(1);
  await preview.scrollIntoViewIfNeeded();
  const seen = await preview.evaluate((el: HTMLElement) => {
    el.click();
    const box = document.querySelector<HTMLDialogElement>('.gallery[open]')!;
    const thumbs = [...box.querySelectorAll<HTMLElement>('[data-thumb]')];
    return {
      flying: box.dataset.flying,
      current: thumbs.map((thumb) => thumb.hasAttribute('aria-current')),
      borders: thumbs.map((thumb) => getComputedStyle(thumb).boxShadow.includes('0px 0px 0px 2px')),
    };
  });
  expect(seen.flying).toBe('');
  expect(seen.current.indexOf(true)).toBe(1);
  expect(seen.borders).toEqual(seen.current);
  expect(seen.borders.filter(Boolean)).toHaveLength(1);
});

for (const slug of ['quizify', 'season-colors'])
  test(`the large picture of ${slug} has its border on the way, and goes over the small previews`, async ({ page }) => {
    await openProject(page, slug);
    const preview = tray(page).locator(':is(.reel, .show) .thumb').nth(1);
    await preview.scrollIntoViewIfNeeded();
    const seen = await preview.evaluate((el: HTMLElement) => {
      el.click();
      const box = document.querySelector<HTMLDialogElement>('.gallery[open]')!;
      const order = (part: string) => Number(getComputedStyle(box.querySelector(part)!).zIndex);
      const shadow = (part: Element) => getComputedStyle(part).boxShadow;
      return {
        own: shadow(box.querySelector('.flyer')!),
        last: shadow(box.querySelectorAll('.slide')[1].querySelector('.film, img')!),
        over: order('.sky') > order('.thumbs'),
        // The same number, and the previews come later in the page, so they are in front.
        arrows: order('.gallery-step') === order('.thumbs'),
      };
    });
    expect(seen.own).toContain('0px 0px 0px 1px');
    expect(seen.own).toBe(seen.last);
    expect(seen.over).toBe(true);
    expect(seen.arrows).toBe(true);
  });
