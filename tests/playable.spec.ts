import type { Context, Picture } from '../src/scripts/drawing/tools';
import { rowsOf } from '../src/scripts/drawing/letters';
import { Faces } from '../src/scripts/games/faces';
import { Invaders, RIGHT } from '../src/scripts/games/invaders';
import { Marking } from '../src/scripts/games/marking';
import { Orders } from '../src/scripts/games/orders';
import type { Game } from '../src/scripts/games/playable';
import { Tennis } from '../src/scripts/games/tennis';
import ranking from '../src/scripts/pictures/ranking';
import calendar from '../src/scripts/pictures/calendar';
import equaliser from '../src/scripts/pictures/equaliser';
import bugs from '../src/scripts/pictures/bugs';
import farmer from '../src/scripts/pictures/farmer';
import exam from '../src/scripts/pictures/exam';
import { fakeCanvas } from './canvas';
import { catchIt, drag, expect, middle, openProject, test, tray } from './page';

/** A canvas that checks and notes what is drawn. */
const paper = (own: Record<string, (...values: number[]) => unknown> = {}) => {
  const calls: string[] = [];
  const context = fakeCanvas({
    cols: 80,
    calls: own,
    other: (name, values) => {
      for (const value of values) if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(`${name} got ${values}`);
      calls.push(`${name} ${values.map((value) => (typeof value === 'number' ? value.toFixed(2) : ''))}`);
    },
  });
  return { calls, context };
};
/** Plays a game with `act` before each frame, until it ends. */
const play = <T extends Game>(game: T, act: (game: any, t: number) => void, most = 300) => {
  const { context } = paper();
  let t = 0;
  while (!game.ending && t < most) {
    t += 1 / 60;
    act(game, t);
    game.run(context, t);
  }
  return { game: game as any, t };
};

const PICTURES: Record<string, Picture> = {
  hercules: ranking,
  clientvision: calendar,
  'slack-to-spotify': equaliser,
  'llm-bug-detection': bugs,
  freshquet: farmer,
  quizify: exam,
};

/** Looks for something to catch, from the start of the picture on. Tells when and where it was there. */
const search = (picture: Picture, context: Context) => {
  picture.hands!.reset();
  let first: { t: number; x: number; y: number } | undefined;
  let frames = 0;
  let most = 0;
  for (let i = 0; i < 60 * 14; i++) {
    const t = i / 60;
    picture.draw(context, t, 6);
    let here = 0;
    for (let x = -32; x <= 32; x += 2)
      for (let y = -16; y <= 16; y += 2) {
        if (!picture.hands!.over(x, y)) continue;
        here++;
        first ??= { t, x, y };
      }
    if (here) frames++;
    most = Math.max(most, here / (33 * 17));
  }
  return { first: first!, share: frames / (60 * 14), most };
};
/** Goes on until something can be caught, and catches it. */
const start = (picture: Picture, context: Context) => {
  const { t, x, y } = search(picture, context).first;
  picture.hands!.reset();
  for (let i = 0; i / 60 <= t; i++) picture.draw(context, i / 60, 6);
  expect(picture.hands!.over(x, y)).toBe('tap');
  picture.hands!.tap(x, y);
  return t;
};

for (const [slug, picture] of Object.entries(PICTURES).filter(([slug]) => slug !== 'hercules'))
  test(`the picture of ${slug} hides its game: it takes the right place at the right moment`, () => {
    const { first, share, most } = search(picture, paper().context);
    // Not at rest, not for most of the time, and never on most of the picture.
    expect(first.t).toBeGreaterThan(1);
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.75);
    expect(most).toBeLessThan(0.4);
  });

/** The places that start the game, from those in `places`, at the moment `t` of the picture. */
const starts = (picture: Picture, t: number, places: [number, number][]) => {
  picture.hands!.reset();
  picture.draw(paper().context, t, 6);
  return places.filter(([x, y]) => picture.hands!.over(x, y));
};

test('the whole equaliser starts the beat machine while the songs come in, and a song in the air does not', () => {
  const bars = Array.from({ length: 10 }, (_, i): [number, number] => [3 * i, 0]);
  for (const t of [2.2, 5, 7.9, 10.5]) expect(starts(equaliser, t, bars), `${t} s`).toEqual(bars);
  // Before and after, it is large and in the middle.
  for (const t of [0.5, 11.5]) expect(starts(equaliser, t, bars), `${t} s`).toEqual([]);
  // The messages, and the first song just after it leaves.
  expect(starts(equaliser, 3.4, [[-25, -11], [-15, 0], [-8, -14]])).toEqual([]);
});

test('every product starts the orders, in the air and on the phone', () => {
  const products: [number, number][] = [[11, -8], [20, -8], [11, 3], [20, 3]];
  for (const [t, there] of [[3.3, 1], [4, 2], [4.7, 3], [5.4, 4], [7, 4]]) expect(starts(farmer, t, products), `${t} s`).toEqual(products.slice(0, there));
  // The first one in the air, on its way to the phone.
  expect(starts(farmer, 2.9, [[2, -10]])).toHaveLength(1);
  // After the order, the products are gone.
  for (const t of [1, 7.5, 9]) expect(starts(farmer, t, products), `${t} s`).toEqual([]);
});

for (const [slug, picture] of Object.entries(PICTURES))
  test(`the game of ${slug} takes any hand, and gives the picture back`, () => {
    const hands = picture.hands!;
    const { calls, context } = paper();
    const drawn = (t: number) => {
      calls.length = 0;
      picture.draw(context, t, 6);
      return calls.join('\n');
    };
    hands.reset();
    const rest = drawn(0);
    let t = start(picture, context);
    let down = false;
    for (let i = 0; i < 60 * 25; i++) {
      t += 1 / 60;
      const seed = (k: number) => Math.abs(Math.sin((i + 1) * k) * 43758.5) % 1;
      // The speaker needs a browser.
      const [x, y] = [-32 + 50 * seed(12.9), -16 + 32 * seed(78.2)];
      hands.move?.(x, y);
      if (down) hands.pull?.(x / 2, y / 2);
      if (i % 9 === 0) {
        if (down) hands.release?.();
        down = false;
        const what = hands.over(x, y);
        if (what === 'tap') hands.tap(x, y);
        if (what === 'pull') {
          down = true;
          hands.pull!(0, 0);
        }
      }
      drawn(t);
    }
    if (down) hands.release?.();
    // Then nobody is there. A game that goes on by itself also ends.
    let back = false;
    for (let i = 0; i < 60 * 90 && !back; i++) back = drawn((t += 1 / 60)) === rest;
    expect(back).toBe(true);
  });

test('tennis: the ball starts the game at every moment, and nothing else does', () => {
  const { context } = paper();
  const hands = ranking.hands!;
  hands.reset();
  for (let i = 0; i < 60 * 9; i++) {
    ranking.draw(context, i / 60, 6);
    let places = 0;
    for (let x = -36; x <= 36; x += 2) for (let y = -20; y <= 20; y += 2) if (hands.over(x, y)) places++;
    expect(places, `at ${i / 60}`).toBeGreaterThan(5);
    expect(places, `at ${i / 60}`).toBeLessThan(60);
  }
});

test('tennis: the ball of the picture gets large, and then goes to the hand of the player without a jump', () => {
  const pictures: number[] = [];
  const game: any = new Tennis(0, { ball: [13.5, 10], picture: () => pictures.push(1) });
  const balls: { x: number; y: number; r: number }[] = [];
  // The ball is the last circle.
  const { context } = paper({ arc: (x, y, r) => balls.push({ x, y, r }), translate: (x, y) => balls.push({ x, y, r: 0 }) });
  let before: { x: number; y: number; r: number } | undefined;
  let largest = 0;
  for (let t = 1 / 60; t < 2.6; t += 1 / 60) {
    balls.length = 0;
    game.run(context, t);
    const last = balls.at(-1)!;
    // The opening moves the paper to the ball, and the match does not.
    const now = t < 1.85 ? { ...balls.findLast(({ r }) => !r)!, r: last.r } : last;
    if (before) {
      expect(Math.hypot(now.x - before.x, now.y - before.y), `at ${t}`).toBeLessThan(3);
      expect(Math.abs(now.r - before.r), `at ${t}`).toBeLessThan(1.6);
    }
    largest = Math.max(largest, now.r);
    before = now;
  }
  expect(largest).toBeCloseTo(13, 0);
  expect(pictures.length).toBeGreaterThan(10);
});

test('tennis: the racket is at the ball when it hits it', () => {
  let strokes = 0;
  const own: any = new Tennis(0);
  const run = own.stroke;
  own.stroke = function (player: number, off: number) {
    run.call(this, player, off);
    // A racket also swings at a ball that is too far away.
    if (Math.abs(off) > 5) return;
    const [angle, long] = this.racket(player, 0);
    const at = player ? this.machine : this.you;
    const way = player ? -1 : 1;
    // From the player to the strings, and there is the ball.
    expect(Math.abs(-way * 29 + way * long * Math.cos(angle) - this.ball.x)).toBeLessThan(2);
    expect(Math.abs(at + long * Math.sin(angle) - (this.ball.speed ? this.ball.goal : this.ball.y))).toBeLessThan(1);
    strokes++;
  };
  play(own, (one, t) => one.move(0, (one.ball.way < 0 ? one.ball.goal : 3) + 5 * Math.sin(t * 3)), 60);
  expect(strokes).toBeGreaterThan(10);
});

test('tennis: someone who gets every ball becomes number 1, and someone who gets none loses', () => {
  const won = play(new Tennis(0), (game, t) => game.move(0, (game.ball.way < 0 ? game.ball.goal : 3) + 3.5 * Math.sin(t * 3)), 900).game;
  expect(won.ending[0]).toBe('NO 1!');
  const lost = play(new Tennis(0), (game) => game.move(0, game.ball.goal > 3 ? -7 : 13)).game;
  // The machine also misses a ball now and then, so they can win a game.
  expect(lost.ending[1]).toBe('MACHINE WINS');
  expect(lost.level).toBeLessThan(3);
});

test('faces: the right one goes on, and a wrong one ends it', () => {
  const faces = play(new Faces(0), (game) => game.over(0, 0) && game.tap(21 * ((game.round < 4 ? game.right : (game.right + 1) % 3) - 1), 0)).game;
  expect(faces.ending[0]).toBe('4');
});

test('faces: words tell what to do first, and the game starts after them or with a tap', () => {
  const faces = PICTURES.clientvision;
  for (const taps of [false, true]) {
    const { calls, context } = paper();
    const began = start(faces, context);
    const at = (t: number) => {
      calls.length = 0;
      faces.draw(context, began + t, 6);
      return calls.length;
    };
    // The words come letter by letter, so there is more and more to draw.
    expect(at(0.2)).toBeLessThan(at(0.7));
    expect(faces.hands!.over(0, 0)).toBe('tap');
    if (taps) faces.hands!.tap(0, 0);
    const wordsThere = at(0.75);
    if (taps) expect(calls.some((call) => call.startsWith('strokeRect'))).toBe(true);
    else expect(calls.some((call) => call.startsWith('strokeRect'))).toBe(false);
    expect(wordsThere).toBeGreaterThan(0);
    at(1.5);
    expect(calls.some((call) => call.startsWith('strokeRect'))).toBe(true);
  }
});

/** The bug game for `most` seconds, without a drawing, because it needs many of them. */
const invade = (act: (game: any, t: number) => void, most = 300) => {
  const nothing = fakeCanvas();
  const game: any = new Invaders(0);
  let t = 0;
  while (!game.ending && t < most) {
    t += 1 / 60;
    act(game, t);
    game.run(nothing, t);
  }
  return { game, t };
};

test('invaders: ChatGPT and SonarQube get as many shots right as in the study', () => {
  const shots = { gpt: 0, sonar: 0 };
  const { game } = invade((own, t) => {
    if (t < 0.02) {
      const aim = own.aim;
      own.aim = (by: 'gpt' | 'sonar', ...rest: unknown[]) => {
        shots[by]++;
        aim.call(own, by, ...rest);
      };
    }
    // The visitor does nothing, nothing falls, and the bugs stay up. The second wave always comes again, with SonarQube.
    own.fired = own.dropped = Infinity;
    own.swarm.y = -10;
    if (!own.bugs.length) own.wave = 1;
    if (own.sonar) own.sonar.x = 20 * Math.sin(t);
  }, 1500);
  expect(shots.gpt).toBeGreaterThan(700);
  // A good shot can come after another one got its bug, so it is a little less.
  expect(game.got.gpt / shots.gpt).toBeGreaterThan(RIGHT.gpt - 0.12);
  expect(game.got.gpt / shots.gpt).toBeLessThan(RIGHT.gpt + 0.05);
  expect(game.got.sonar / shots.sonar).toBeGreaterThan(0.03);
  expect(game.got.sonar / shots.sonar).toBeLessThan(0.13);
});

test('invaders: someone who only stands there loses, and someone who goes away from the drops gets further', () => {
  const still = invade(() => {});
  expect(still.t).toBeLessThan(200);
  expect(still.game.ending).toBeInstanceOf(Function);
  const waves = Array.from({ length: 5 }, () => {
    const { game } = invade((own) => {
      const bad = (x: number) => own.drops.some((drop: any) => drop.y > -3 && drop.y < 16 && Math.abs(drop.x - x) < 5.6);
      const middles = own.bugs.map((bug: any) => own.placeOf(bug).x + own.size.w / 2 + 2 * own.swarm.way);
      const nearest = (list: number[]) => list.sort((a, b) => Math.abs(a - own.you) - Math.abs(b - own.you))[0] ?? 0;
      let to = nearest(middles);
      if (bad(own.you) || bad(to)) to = nearest(Array.from({ length: 57 }, (_, x) => x - 28).filter((x) => !bad(x)));
      own.move(own.you + Math.max(-0.7, Math.min(0.7, to - own.you)));
    });
    return game.wave;
  });
  expect(waves.sort((a, b) => a - b)[2]).toBeGreaterThan(5);
});

test('invaders: the result stays long enough to read it, and a finger that still plays does not skip it', () => {
  const { calls, context } = paper();
  const hands = bugs.hands!;
  let t = start(bugs, context);
  // Nobody moves the ship, but a hand is there, or the picture would come back.
  const frame = () => {
    calls.length = 0;
    bugs.draw(context, (t += 1 / 60), 6);
  };
  while (hands.over(0, 0) === 'pull' && t < 300) {
    hands.move!(0, 0);
    frame();
  }
  expect(t).toBeLessThan(300);
  const ended = t;
  while (t < ended + 1.3) frame();
  expect(hands.over(0, 0)).toBeUndefined();
  while (t < ended + 7.5) frame();
  // Here, a tap anywhere starts the next round. The picture has no bug in this corner.
  expect(hands.over(33, -16)).toBe('tap');
  while (t < ended + 8.2) frame();
  expect(hands.over(33, -16)).toBeUndefined();
});

test('invaders: a drop takes one of three lives, the code stops it, and the ship fits between those of the large bug', () => {
  const { context } = paper();
  const game: any = new Invaders(0);
  let t = 0;
  const wait = (seconds: number) => {
    for (const end = t + seconds; t < end; ) game.run(context, (t += 1 / 60));
  };
  wait(1.6);
  game.dropped = Infinity;
  const free = [-23, -11, 5, 14].find((x) => !game.code.has(`${x},5`))!;
  game.move(free);
  game.drops = [{ x: free, y: 0 }];
  wait(1.5);
  expect(game.lives).toBe(2);
  // For a moment after that, nothing can happen.
  game.drops = [{ x: free, y: 8 }];
  wait(0.5);
  expect(game.lives).toBe(2);
  const before = game.code.size;
  game.drops = [{ x: -4, y: 0 }];
  game.move(-4);
  wait(1.5);
  expect(game.lives).toBe(2);
  expect(game.code.size).toBeLessThan(before);
  // The third wave is the large bug.
  Object.assign(game, { bugs: [], wave: 2, next: 0, drops: [] });
  wait(0.1);
  expect(game.boss).toBe(true);
  game.dropped = 0;
  wait(0.02);
  const [a, b] = game.drops.map(({ x }: { x: number }) => x);
  expect(b - a).toBeGreaterThan(2 * 4.6 + 2);
});

test('orders: words tell what to do first, and a tap or some time starts the game', () => {
  for (const taps of [false, true]) {
    const { calls, context } = paper();
    const began = start(farmer, context);
    // Only the game has the line for the time, below the boxes.
    const plays = (t: number) => {
      calls.length = 0;
      farmer.draw(context, began + t, 6);
      return calls.some((call) => /^fillRect -31\.00,16\.00,\d+\.00,1\.00$/.test(call));
    };
    expect(plays(0.5)).toBe(false);
    expect(farmer.hands!.over(0, 0)).toBe('tap');
    if (taps) farmer.hands!.tap(0, 0);
    expect(plays(0.6)).toBe(taps);
    plays(1.5);
    expect(plays(1.55)).toBe(true);
  }
});

test('orders: the right products fill the phone, and wrong ones only cost time', () => {
  const boxes = [[-26, -5], [-11, -5], [-26, 7], [-11, 7]];
  const shapes = Array.from({ length: 4 }, () => ['#######']);
  const { game } = play(new Orders(0, shapes, () => {}), (own, t) => {
    if (Math.floor(t * 60) % 15 || own.filled >= 5) return;
    const next = own.order.find((one: any) => one.thrown === undefined);
    if (next && own.done === undefined) own.tap(...boxes[next.product]);
  });
  expect(game.ending[0]).toBe('5');
  const wrong = play(new Orders(0, shapes, () => {}), (own) => {
    const other = [0, 1, 2, 3].find((i) => !own.order.some((one: any) => one.product === i))!;
    own.tap(...boxes[other]);
  });
  expect(wrong.game.ending[0]).toBe('0');
  expect(wrong.t).toBeLessThan(1);
});

test('marking: the sums say the truth about themselves', () => {
  const seen = new Set<boolean>();
  const { game } = play(new Marking(0), (own) => {
    if (own.pick) return;
    const [, a, sign, b, result] = own.sum.match(/^(\d+)([-+X])(\d+)=(\d+)$/)!;
    const real = sign === '+' ? +a + +b : sign === '-' ? +a - +b : +a * +b;
    expect(real === +result, own.sum).toBe(own.right);
    expect(rowsOf(own.sum)[0].length, own.sum).toBeLessThanOrEqual(32);
    seen.add(own.right);
    own.tap(own.right ? -10 : 10);
  });
  expect(seen.size).toBe(2);
  expect(+game.ending[0]).toBeGreaterThan(30);
});

test('a tap beside the ball starts nothing, and who presses it plays tennis with a finger', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  await openProject(page, 'hercules');
  const canvas = tray(page).locator('.figure');
  const from = await middle(canvas);
  await page.touchscreen.tap(from.x, from.y);
  await catchIt(page);
  // The ball spins first.
  await page.waitForTimeout(2200);
  await drag(page, from, { y: 150 });
  await page.waitForTimeout(400);
  await expect(tray(page)).toBeVisible();
  // At rest, a pull still closes it.
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
  await openProject(page, 'hercules');
  await drag(page, await middle(canvas), { y: 150 });
  await expect(tray(page)).toBeHidden();
});
