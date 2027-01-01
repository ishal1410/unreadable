const checks = {
  async 'C# gives the eight numbers'() {
    // Not imported at the top of the file: without C# this check has to fail, and the page has to say so.
    const { ready } = await import('./rules.js');

    // Twice at once, because two starts at the same time would break each other. Later C# has already started.
    const [numbers] = await Promise.all([ready(), ready()]);
    same(numbers, {
      wait: 0.9,
      half: 128,
      speed: 440,
      length: 45,
      tests: 5,
      unread: 2000,
      unreadable: 2600,
      pause: 1.2,
    });
  },

  async 'The numbers of a run and its shots fit together'() {
    const { rules, numbers: { wait, length, tests }, recorded } = await rulesAndRuns();
    const { newRun, step, drop, oneStep } = rules;

    // Not from 0, so that a start that never reaches C# is noticed too.
    const run = newRun(-1);

    // Before its first step a run shows what rules.js has kept from another one. Without a key only the clock moves, so
    // that step tells whether it was right.
    const fresh = { ...run };
    step(run, 0);
    same(run, { ...fresh, time: fresh.time + oneStep });
    let number = 0;
    do {
      number++;

      // With the keys of run 24 every guess and every deed turns up.
      const key = keyAt(recorded[24], number);
      const before = { ...run };
      const happened = step(run, key);
      const { time, x, speed, dir, points, pause, next, over, shot, shots } = run;
      const landed = landings.includes(happened);

      // In a pause the clock and the legs stand still.
      const seconds = before.pause > 0 ? 0 : oneStep;
      same({ step: number, time, x, dir, points, pause, next, over, warning: happened === 'warning' }, {
        step: number,
        time: before.time + seconds,
        x: before.x + speed * seconds,
        dir: seconds && key ? key : before.dir,
        points: shots.reduce((sum, landedShot) => sum + landedShot.points, 0),

        // Only the rules know how long he pauses after a shot and when he warns again.
        pause: landed ? pause : Math.max(0, before.pause - oneStep),
        next: landed ? next : before.next,
        over: time >= length,

        // After the last shot he doesn't warn again, because the next one would land after the end.
        warning: before.time < next && time >= next && next + wait <= length,
      });

      if (happened === 'warning') same([shot.time, shot.x, shot.dir], [time, x, dir]);
      if (landed) {
        const { x: from, dir: way, test, sure, fired, guess, middle, aim, end, far, did, late } = shots.at(-1);
        same({ step: number, open: shot, sameShot: shots.at(-1) === before.shot, test, fired, aim, far, late }, {
          step: number,
          open: null,
          sameShot: true,
          test: shots.length <= tests,
          fired: test || sure,
          aim: middle[test ? 'stop' : guess],
          far: (end - from) * way,
          late: did === 'late',
        });
      }
    } while (!run.over);
    drop(run);
  },

  async 'A dropped run takes no more steps'() {
    const { rules: { newRun, step, drop } } = await rulesAndRuns();
    const dropped = newRun(0);
    drop(dropped);

    // If this one got the number of the dropped run, two people would play in one run.
    const next = newRun(0);
    try {
      step(dropped, 0);
    } catch {
      return;
    } finally {
      drop(next);
    }
    throw new Error('It took one');
  },

  async 'Four runs in turn come out the same as one by one'() {
    const { rules, recorded } = await rulesAndRuns();

    // The page never needs more at once: the player's run, the show, the look back and the replay.
    playAgain(rules, recorded[0], recorded[10], recorded[20], recorded[30]);
  },

  async 'Every letter and digit has its strokes'() {
    const { canvas, tape } = await drawing();
    const signs = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
    const strokes = signs.map(sign => inWords(ordersFor(canvas, () => tape(sign, 0, 0, 60))));
    const missing = signs.filter((_, i) => !strokes[i].includes('"fill"'));
    if (missing.length) throw new Error(`Nothing is drawn for ${missing.join(' ')}`);

    // O and 0 are the same strips of tape, and so are S and 5.
    const different = new Set(strokes).size;
    if (different !== 34) throw new Error(`${different} different ones instead of 34`);
  },

  async 'His picture is as wide as what counts'() {
    const { rules: { newRun, step, drop }, numbers: { half }, recorded } = await rulesAndRuns();
    const { canvas, newScene, moveScene, drawRun } = await drawing();
    const run = newRun(0);
    const scene = newScene(run);
    const looks = new Map();
    for (let number = 1; !run.over; number++) {
      const happened = step(run, keyAt(recorded[37], number));
      moveScene(scene, happened);

      // His guess stands up for the line, and the picture of a shot is a little too large at first. So both need a
      // moment until they are at rest. Only a READ isn't waited for, because he picks that one up at once.
      const { test } = run.shot ?? run.shots.at(-1) ?? {};
      if (happened === 'warning' && run.shot.sure) looks.set(number + 36, 'line');
      if (happened === 'in' || happened === 'out') looks.set(number + (happened === 'in' && !test ? 0 : 18), 'player');
      if (!looks.has(number)) continue;

      const { aim } = run.shot ?? run.shots.at(-1);
      const photos = photosIn(canvas, ordersFor(canvas, () => drawRun(scene, looks.get(number))));

      // The stage draws a run at 0.92 of its own units, with the place that the scene looks at in the middle.
      const wanted = { width: 2 * half * 0.92, middle: 800 + (aim - scene.view) * 0.92 };
      same({ step: number, photos: photos.map(inTenths) }, { step: number, photos: [inTenths(wanted)] });
    }
    const wantedLooks = run.shots.filter(shot => shot.fired).length + run.shots.filter(shot => shot.sure).length;
    same(looks.size, wantedLooks);
    drop(run);
  },

  async "The player's picture is the same whatever he expects"() {
    const { rules: { newRun, step, drop }, recorded } = await rulesAndRuns();
    const { canvas, newScene, moveScene, drawRun } = await drawing();
    const picture = (scene, side) => inWords(ordersFor(canvas, () => drawRun(scene, side)));
    let moments = 0;
    for (const file of [recorded[0], recorded[12], recorded[37]]) {
      // The same keys twice. In the second run he expects something else at every warning, until the shot lands.
      const plays = [0, 1].map(() => newRun(0)).map(run => ({ run, scene: newScene(run) }));
      const [real, other] = plays;
      for (let number = 1; real.run.time < 40; number++) {
        for (const { run, scene } of plays) {
          const happened = step(run, keyAt(file, number));
          if (run === other.run && happened === 'warning' && !run.shot.test) expectSomethingElse(run.shot);
          moveScene(scene, happened);
        }
        if (number % 14 || !real.run.shot || real.run.shot.test) continue;
        moments++;
        const isSame = side => picture(real.scene, side) === picture(other.scene, side);
        if (!isSame('player')) throw new Error(`${file.name}, step ${number}: the player sees a difference`);
        if (isSame('line')) throw new Error(`${file.name}, step ${number}: the line sees none`);
      }
      for (const { run } of plays) drop(run);
    }
    if (moments < 300) throw new Error(`Only ${moments} moments`);
  },

  async 'Whoever opens the page sees the stage'() {
    const page = await openPage();

    // Kept copies have a canvas of their own that isn't on the page.
    const orders = page.drawn.filter(({ canvas }) => canvas.isConnected);
    const stage = inWords(orders);

    // Only his button is so red, only your fur is so brown, and only the sky is as large as the stage.
    const signs = { he: '"#FF1F1F"', you: '"#4A2112"', sky: '0,0,1600,900' };
    const missing = Object.keys(signs).filter(name => !stage.includes(signs[name]));
    if (missing.length) throw new Error(`Not on the stage: ${missing.join(', ')}`);

    // Before the first step the points are the only word.
    same(orders.filter(({ name }) => name === 'fillText').map(({ values: [word] }) => word), ['0']);
    page.frameElement.remove();
  },

  async 'Every file of the offline list is there and is the right one'() {
    const list = await offlineList();
    if (!list) return noList;
    if (list.version !== game.build) return `this page is still build ${game.build}, and ${list.version} is online`;
    const wrong = [];
    await Promise.all(list.assets.map(async ({ url, hash }) => {
      try {
        // The service worker doesn't know an address with ?check, so this file comes from the network. Its store may
        // hold an older build. The browser itself refuses a file with another fingerprint.
        await fetch(`${url}?check`, { integrity: hash, cache: 'no-cache' });
      } catch {
        wrong.push(url);
      }
    }));
    if (wrong.length) throw new Error(`Missing or different: ${wrong.join(', ')}`);
  },

  async 'After this visit the page needs no network'() {
    if (!await offlineList()) return noList;
    const { installing } = await navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' });
    if (installing) await stored(installing);
    const missing = [];
    for (const { name } of [{ name: 'index.html' }, ...performance.getEntriesByType('resource')]) {
      // Nobody needs these offline: the service worker, its list, and the copies that the check above has asked for.
      if (/service-worker(-assets)?\.js$|\?check$/.test(name)) continue;
      if (!await caches.match(name, { cacheName: `offline-cache-${game.build}` })) missing.push(name);
    }
    if (missing.length) throw new Error(`Not stored: ${missing.join(', ')}`);
  },

  async 'Forty runs give the same numbers in the browser'() {
    const { rules, recorded } = await rulesAndRuns();
    const differences = [];
    for (const file of recorded) {
      try {
        playAgain(rules, file);
      } catch ({ message }) {
        differences.push(message);
      }
    }
    const fitting = recorded.length - differences.length;
    if (fitting !== 40) throw new Error(`${fitting} of 40 fit. ${differences[0] ?? 'The file has no more'}`);
  },

  async "Hundreds of runs don't take more and more memory"() {
    const { rules: { newRun, step, drop, memory } } = await rulesAndRuns();
    const afterHundred = () => {
      for (let n = 0; n < 100; n++) {
        const run = newRun(0);

        // He remembers every change of a key. Only with one at each step a run holds enough for memory() to notice.
        // After 60 s every run is over. A loop until run.over might never end if something is wrong.
        for (let number = 1; number <= 60 * 120; number++) step(run, number % 2 ? 1 : -1);
        drop(run);
      }
      return memory();
    };
    const first = afterHundred();
    const second = afterHundred();
    if (second <= first) return;

    // Dropped runs need a little more at first too, and the browser hands out whole pieces. So a third hundred decides.
    // If at least every second run piles up, that fills another piece. If only every third does, this stays green.
    const third = afterHundred();
    if (third <= second) return;
    throw new Error(`After each hundred C# holds ${first}, ${second} and ${third} bytes`);
  },

  // The last one, so that it sees what the others have asked for.
  async 'The page asks only for its own files'() {
    if (!await offlineList()) return noList;
    const own = new URL('./', location).href;
    const strange = performance.getEntriesByType('resource').filter(({ name }) => !name.startsWith(own));
    if (strange.length) throw new Error(strange.map(({ name }) => name).join(', '));
  },
};

const noList = 'not published, or no network';

/** All files of the page, as the build has written them down. The service worker never stores the list itself. */
async function offlineList() {
  try {
    const script = await (await fetch('service-worker-assets.js', { cache: 'no-store' })).text();
    const { version, assets } = JSON.parse(script.slice(script.indexOf('{'), script.lastIndexOf('}') + 1));
    // The development server has a list too, but it is wrong after every edit. Only a published page names a commit.
    return /^[0-9a-f]{7}$/.test(version) ? { version, assets } : null;
  } catch {
    return null;
  }
}

/** Waits until the service worker has stored every file. With one wrong file it gives up and stores nothing. */
function stored(worker) {
  return new Promise((done, fail) => {
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant') fail(new Error('The service worker gave up'));
      else done();
    });
  });
}

/** The rules, and the forty recorded runs that the tests in C# compare with too. */
async function rulesAndRuns() {
  const rules = await import('./rules.js');
  const numbers = await rules.ready();
  const file = await (await fetch('golden.json')).json();
  const recorded = file.map(({ who, said, ...run }, number) => ({
    ...run,
    name: `run ${number} (${who})`,
    steps: said.at(-1)[0],
    said: new Map(said.map(([step, word]) => [step, reports[word]])),
  }));
  return { rules, numbers, recorded };
}

/** What the file calls the reports of a step. */
const reports = { flash: 'warning', hit: 'in', dodge: 'out', click: 'none', over: 'over' };

/** The reports that say a shot has landed. */
const landings = ['in', 'out', 'none'];

/** The file only says from which step on another key is down. */
function keyAt({ keys }, number) {
  return keys.findLast(([from]) => from <= number)[1];
}

/** Plays recorded runs again, one step each in turn. The first thing that isn't as recorded is an error. */
function playAgain({ newRun, step, card, drop }, ...recorded) {
  const plays = recorded.map(file => ({ file, run: newRun(0) }));
  const steps = Math.max(...recorded.map(file => file.steps));
  for (let number = 1; number <= steps; number++) {
    for (const { file, run } of plays) {
      const happened = step(run, keyAt(file, number));
      compareStep(file, run, number, happened);
    }
  }
  for (const { file, run } of plays) {
    compareCard(file, run, card(run));
    drop(run);
  }
}

function compareStep({ name, said, beats }, { shot, shots }, number, happened) {
  const wanted = said.get(number) ?? 'nothing';
  if (happened !== wanted) throw new Error(`${name}, step ${number}: ${happened} instead of ${wanted}`);

  // What he knows at the warning is compared right there. Worked out afterwards it would be no guess.
  if (happened === 'warning') {
    compare(`${name}, shot ${shots.length + 1}`, valuesOf(shot), beats[shots.length].slice(0, 8));
  }
  if (landings.includes(happened)) {
    compare(`${name}, shot ${shots.length}`, valuesOf(shots.at(-1)), beats[shots.length - 1]);
  }
}

/** A shot in the order of the file. He knows the first eight of these 13 values when he warns. */
function valuesOf({ time, moving, guess, sure, chance, aim, end, where, did, hit, points }) {
  return {
    time,
    moving,
    guess,
    sure,
    'chance for on': chance.on,
    'chance for stop': chance.stop,
    'chance for back': chance.back,
    'middle of the photo': aim,
    end,
    place: where,
    deed: did,
    hit,
    points,
  };
}

/** The file has no sentences, but it knows the numbers in the first two. */
function compareCard({ name, card: recorded }, { shots }, { word, points, sharp, taken, lines }) {
  const { score, sure, reads, late, named } = recorded;
  const [kind, , , count, of] = named[0] ?? [];
  const afterTests = shots.filter(({ test }) => !test);

  // Never and twice are recorded as how often you didn't, and the card says how often you did.
  const times = ['never', 'twice'].includes(kind) ? of - count : count;

  // Whoever was late too often reads that instead of a habit. How often that is, the tests in C# check.
  const tooLate = lines[1].startsWith('You moved too late');
  const habit = tooLate ? `${late} of ${afterTests.length}` : kind && `${times} of ${of}`;
  const numbersIn = sentence => /\d+ of \d+/.exec(sentence)?.[0];
  compare(`${name}, card`, {
    word,
    points,
    'pictures taken': taken,
    'sharp pictures': sharp,
    'late shots': afterTests.filter(shot => shot.late).length,
    'numbers in sentence 1': numbersIn(lines[0]),
    'numbers in sentence 2': numbersIn(lines[1]),

    // About the third one the file knows nothing. So at least it has to be there and say something else.
    'different sentences': new Set(lines).size,
  }, [recorded.word, score, sure, reads, late, `${reads} of ${sure}`, habit, 3]);
}

/** The first value that isn't as recorded is an error. The file has six decimals, and a half goes up. */
function compare(place, values, recorded) {
  const names = Object.keys(values);
  recorded.forEach((wanted, i) => {
    const value = values[names[i]];
    const came = typeof value === 'number' ? Math.round(value * 1e6) / 1e6 : value;
    if (came !== wanted) throw new Error(`${place}, ${names[i]}: ${came} instead of ${wanted}`);
  });
}

/**
 * Puts things in the place of the browser's own, so that the checks see what a page does. So far it is the canvas: it
 * paints nothing and writes down what it is asked to draw. Places and the width of words are the real ones.
 */
function standIns(page, whenDrawn = () => {}) {
  page.drawn = [];
  const pen = page.CanvasRenderingContext2D.prototype;
  const { getTransform } = pen;
  const paints = /^(fill|stroke|drawImage)/;
  const names = new WeakMap();
  const inWord = value => {
    if (typeof value !== 'object') return value;
    if (!names.has(value)) names.set(value, `image ${page.drawn.length}`);
    return names.get(value);
  };

  // A light is known by its colours, or nobody would notice that his eye turns red when he is sure.
  const light = page.CanvasGradient.prototype;
  const { addColorStop } = light;
  light.addColorStop = function (...stop) {
    names.set(this, `${names.get(this) ?? 'light'} ${stop.join(' ')}`);
    addColorStop.apply(this, stop);
  };
  const write = (context, name, values) => {
    // A real canvas says nothing about this and just leaves the piece out.
    if (values.includes(NaN) || values.includes(undefined)) throw new Error(`${name} was given ${values.join(', ')}`);
    const at = paints.test(name) ? getTransform.call(context) : null;
    page.drawn.push({ canvas: context.canvas, name, values: values.map(inWord), at });
    whenDrawn();
  };
  for (const [name, { get, set, value }] of Object.entries(Object.getOwnPropertyDescriptors(pen))) {
    if (set) {
      Object.defineProperty(pen, name, {
        get,
        set(given) {
          write(this, name, [given]);
          set.call(this, given);
        },
      });
    } else if (typeof value === 'function' && name !== 'constructor') {
      pen[name] = function (...values) {
        write(this, name, values);
        return paints.test(name) ? undefined : value.apply(this, values);
      };
    }
  }
}

/** The page as a visitor opens it, in a frame. It is given back as soon as it has drawn something. */
function openPage() {
  const frame = document.createElement('iframe');
  Object.assign(frame, { src: 'index.html', width: 1280, height: 720 });
  return new Promise((done, fail) => {
    // The first script of index.html calls this, before anything else of the page runs.
    window.standIns = page => {
      standIns(page, () => done(page));
      page.addEventListener('error', ({ message }) => fail(new Error(message ?? 'A file is missing')), true);
    };
    frame.addEventListener('load', () => frame.contentWindow.drawn || fail(new Error('It never called standIns')));
    document.body.append(frame);

    // The page itself has no timer, but without one here a page that never draws would hold up all checks.
    setTimeout(() => fail(new Error('It has drawn nothing for a minute')), 60_000);
  });
}

/** Everything that draws, and a canvas for it. */
async function drawing() {
  const look = await import('./look.js');
  const canvas = document.createElement('canvas');
  look.stage(canvas);
  look.setNight('cloud9');
  return { ...look, canvas };
}

/** What this canvas is asked to draw. What goes onto other canvases are copies that are kept for later. */
function ordersFor(canvas, draw) {
  window.drawn.length = 0;
  draw();
  return window.drawn.filter(order => order.canvas === canvas);
}

function inWords(orders) {
  return JSON.stringify(orders.map(({ name, values }) => [name, ...values]));
}

/** The photos that are larger than those on the line, in units of the stage. A photo is 1.34 times as high as wide. */
function photosIn(canvas, orders) {
  const unit = canvas.width / 1600;
  return orders
    .filter(({ name, values: [, , , w, h] }) => name === 'drawImage' && Math.abs(h / w - 1.34) < 0.01)
    .map(({ values: [, x, y, w, h], at }) => ({
      width: w * Math.hypot(at.a, at.b) / unit,
      middle: (at.a * (x + w / 2) + at.c * (y + h / 2) + at.e) / unit,
    }))
    .filter(({ width }) => width > 100);
}

function inTenths({ width, middle }) {
  return { width: width.toFixed(1), middle: middle.toFixed(1) };
}

/** Another guess, sure instead of not sure, other chances, and his picture somewhere else. */
function expectSomethingElse(shot) {
  const further = 300;
  Object.assign(shot, {
    guess: shot.guess === 'on' ? 'back' : 'on',
    sure: !shot.sure,
    fired: !shot.fired,
    chance: { on: 0.1, stop: 0.3, back: 0.6 },
    middle: { on: shot.middle.on + further, stop: shot.middle.stop + further, back: shot.middle.back + further },
    aim: shot.aim + further,
  });
}

/** One picture of a recorded run, to lay it beside the design. Runs count from 0, steps from 1. */
export async function showMoment(number, last, side, night) {
  const { rules: { newRun, step }, recorded } = await rulesAndRuns();
  const { stage, setNight, newScene, moveScene, drawRun } = await import('./look.js');
  const canvas = document.querySelector('canvas');
  document.body.replaceChildren(canvas);
  stage(canvas);
  setNight(night);
  const run = newRun(0);
  const scene = newScene(run);
  for (let n = 1; n <= last; n++) moveScene(scene, step(run, keyAt(recorded[number], n)));
  drawRun(scene, side);
  document.title = `Run ${number}, step ${last}, ${side}, ${night}`;
}

/** A check that can't look gives back the reason. The sum goes into the title, where a script outside can read it. */
export async function runChecks() {
  standIns(window);
  const list = document.createElement('ol');
  document.body.replaceChildren(list, document.querySelector('#offline'));
  const failed = [];
  let skipped = 0;
  for (const [name, check] of Object.entries(checks)) {
    const line = document.createElement('li');

    // Some checks hold up the page for seconds. Without their names it would look as if nothing happened any more.
    line.textContent = `Checking: ${name}`;
    list.append(line);
    try {
      const reason = await check();
      if (reason) skipped++;
      line.textContent = reason ? `not checked: ${reason}. ${name}` : `OK: ${name}`;
    } catch (error) {
      failed.push(name);
      line.textContent = `FAILED: ${name}. ${error.message}`;
    }
  }
  const all = Object.keys(checks).length;
  document.title = failed.length
    ? `FAILED ${failed.length} of ${all}: ${failed.join(', ')}`
    : `OK ${all - skipped} of ${all}${skipped ? `, ${skipped} not checked` : ''}`;
}

function same(got, wanted) {
  const gotText = JSON.stringify(got);
  const wantedText = JSON.stringify(wanted);
  if (gotText !== wantedText) throw new Error(`${gotText} instead of ${wantedText}`);
}
