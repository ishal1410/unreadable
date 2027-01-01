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
    const { rules: { newRun, step, drop }, numbers: { wait, length, tests }, recorded } = await rulesAndRuns();

    // Not from 0, so that a start that never reaches C# is noticed too.
    const run = newRun(-1);

    // Before its first step a run shows what rules.js has kept from another one. Without a key only the clock moves, so
    // that step tells whether it was right.
    const fresh = { ...run };
    step(run, 0);
    same(run, { ...fresh, time: fresh.time + 1 / 120 });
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
      const seconds = before.pause > 0 ? 0 : 1 / 120;
      same({ step: number, time, x, dir, points, pause, next, over, warning: happened === 'warning' }, {
        step: number,
        time: before.time + seconds,
        x: before.x + speed * seconds,
        dir: seconds && key ? key : before.dir,
        points: shots.reduce((sum, landedShot) => sum + landedShot.points, 0),

        // Only the rules know how long he pauses after a shot and when he warns again.
        pause: landed ? pause : Math.max(0, before.pause - 1 / 120),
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

/** A check that can't look gives back the reason. The sum goes into the title, where a script outside can read it. */
export async function runChecks() {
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
