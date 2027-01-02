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
      const photos = photosIn(ordersFor(canvas, () => drawRun(scene, looks.get(number))));

      // The stage draws a run at 0.92 of its own units, with the place that the scene looks at in the middle.
      const wanted = { width: 2 * half * 0.92, middle: 800 + (aim - scene.view) * 0.92 };
      same({ step: number, photos: photos.map(inTenths) }, { step: number, photos: [inTenths(wanted)] });
    }
    const wantedLooks = run.shots.filter(shot => shot.fired).length + run.shots.filter(shot => shot.sure).length;
    same(looks.size, wantedLooks);
    drop(run);
  },

  async "The player's picture and sound are the same whatever he expects"() {
    const { recorded } = await rulesAndRuns();
    const pages = [await openPage(), await openPage()];
    let moments = 0;
    for (const night of pages[0].look.nightNames) {
      for (const file of [recorded[0], recorded[12], recorded[37]]) {
        // The same keys on both pages. On the second one he expects something else at every warning, until it lands.
        for (const page of pages) {
          page.look.setNight(night);
          startRun(page);

          // Once more, should the page have chosen another one for this run. And one of the runs is a slow one.
          page.look.setNight(night);
          if (file === recorded[12]) page.document.querySelector('#slow').click();
        }
        expectSomethingElse(pages[1].game.run);
        let asked = false;
        while (pages[0].game.screen !== 'card') {
          // In the last run somebody stands still until he asks.
          const { alone } = pages[0].game.scene;
          const rests = file === recorded[37] && pages[0].game.run.time > 20 && !asked;
          asked ||= rests && alone > 11;
          for (const page of pages) {
            if (!rests) holdAsRecorded(page, file);
            else if (asked) press(page, codes[1]);
            else release(page);
          }
          const [real, other] = pages.map(page => playersSide(page, 0.05));
          const { run } = pages[0].game;
          const place = `${night}, ${file.name}, ${run.time.toFixed(2)} s`;
          if (real !== other) throw new Error(`${place}: the player can tell. ${firstDifference(real, other)}`);
          if (!run.shot || run.shot.test) continue;
          moments++;
          const [line, otherLine] = pages.map(page => inWords(pictureOfTheLine(page)));
          if (line === otherLine) throw new Error(`${place}: the line sees no difference`);
        }
        for (const page of pages) passTime(page, 1.5);
      }
    }
    if (moments < 300) throw new Error(`Only ${moments} moments`);
    for (const page of pages) page.frameElement.remove();
  },

  async 'The title is there before the rules are'() {
    let letRulesCome;
    const page = await openFrame('index.html', new Promise(done => { letRulesCome = done; }));
    const look = await page.use('look.js');
    const { words, orders } = passTime(page, 0.5);

    // Only his button is so red, only your fur is so brown, and only the sky is as large as the stage.
    const drawn = inWords(orders);
    const signs = { he: '"#FF1F1F"', you: '"#4A2112"', sky: '0,0,1600,900' };
    const missing = Object.keys(signs).filter(name => !drawn.includes(signs[name]));
    if (missing.length) throw new Error(`Not on the stage: ${missing.join(', ')}`);
    if (!await hasTape(orders, 'UNREADABLE', 104)) throw new Error('The name is missing');
    same(look.drawnKeys().map(({ way }) => way), [-1, 1]);

    // Whoever presses a key too early gets the run as soon as C# is there.
    press(page, 'ArrowRight');
    passTime(page, 0.05);
    same(page.game.screen, 'show');
    letRulesCome();
    const { length } = await (await page.use('rules.js')).ready();
    passTime(page, 0.05);
    same(page.game.screen, 'count');

    // The title can't ask the rules how long a run is.
    const sentences = ['He takes your picture before you get there.', `Stay blurry for ${length} seconds.`];
    same(sentences.filter(sentence => !words.includes(sentence)), []);
    same(page.game.errors, 0);
    page.frameElement.remove();
  },

  async 'A run goes from the count to the points, in 60 seconds at most'() {
    const page = await openPage();
    const { play } = await sounds();
    startRun(page);
    const { run } = page.game;
    const beeps = [];
    let seconds = 0;
    for (; page.game.screen === 'count'; seconds += 1 / 60) {
      const { orders, words, notes } = passTime(page, 1 / 60);
      const digit = Math.ceil(run.time / -0.8);
      if (run.time < -0.02) {
        if (!await hasTape(orders, `${digit}`, 92)) throw new Error(`No ${digit} at ${run.time}`);
        if (!words.includes('Get out of the picture!')) throw new Error(`No sign at ${run.time}`);
      }
      if (!notes.length) continue;
      sameSounds(`The beep at ${run.time}`, notes, play('count', digit));
      beeps.push(run.time.toFixed(1));
    }
    same(beeps, noSound ? [] : ['-2.4', '-1.6', '-0.8']);
    if (Math.abs(seconds - 2.4) > 0.02) throw new Error(`The count takes ${seconds} s`);
    if (run.x === page.startsAt) throw new Error("You can't run yet in the count");

    // Without letting go of the key: that counts as being there.
    let pictures = 0;
    for (; page.game.screen !== 'card' && pictures < 4000; pictures++) {
      if (passTime(page, 1 / 60).words.includes('Still there?')) throw new Error('He asks somebody who holds a key');
    }
    same(page.game.screen, 'card');
    if (pictures > 3600) throw new Error(`It takes ${pictures / 60} s`);

    // Whoever is still running must not start the next run.
    release(page);
    passTime(page, 1);
    press(page, 'ArrowLeft');
    release(page);
    same(page.game.screen, 'card');
    const { words } = passTime(page, 0.5);
    same(words, [run.points.toLocaleString('en-US')]);
    startRun(page);
    const { time, points, shots } = page.game.run;
    same([time, points, shots.length, page.game.errors], [-2.4, 0, 0, 0]);
    page.frameElement.remove();
  },

  async 'After each shot you see, read and hear what happened'() {
    const { numbers, recorded } = await rulesAndRuns();
    const { play } = await sounds();
    const page = await openPage();
    const seen = {};
    for (const file of [recorded[0], recorded[12], recorded[37]]) {
      startRun(page);
      const { run, scene } = page.game;
      let named = null;
      let checked = 0;
      let turn = scene.turns.at(-1);
      while (page.game.screen !== 'card') {
        holdAsRecorded(page, file);
        const before = { open: run.shot, landed: run.shots.length, looksBack: page.game.screen === 'look back' };
        const picture = passTime(page, 1 / 60);
        const place = `${file.name}, ${run.time.toFixed(2)} s`;
        const shot = run.shots.at(-1);
        const looksBack = page.game.screen === 'look back';

        // The first READ is seen and heard only after the look back.
        const justLanded = before.looksBack ? !looksBack : !looksBack && run.shots.length > before.landed;

        // Two steps make one picture, so several sounds may belong to it. None may be missing and none too many.
        const wanted = [];
        const warnsAgain = looksBack && !before.looksBack && { shot, shots: run.shots.slice(0, -1) };
        const warned = run.shot && !before.open ? run : warnsAgain;
        if (warned) wanted.push(...warningSounds(warned, numbers).map(sound => play(...sound)));
        if (justLanded) wanted.push(...soundsOf(shot, scene.landed.pause / numbers.pause).map(sound => play(...sound)));
        if (scene.turns.at(-1) !== turn) wanted.push(play(scene.running ? 'scuff' : 'rustle'));
        turn = scene.turns.at(-1);
        if (page.game.screen !== 'count') sameSounds(place, picture.notes, wanted.flat());

        if (run.shot) {
          checkWarning(place, picture, page.game, numbers);
          continue;
        }
        if (!shot || page.game.screen !== 'run') continue;
        const { age, pause } = scene.landed;
        const kind = kindOf(shot);
        const rest = kind === 'read' ? pause - 1 / 40 : 0.15;
        if (kind !== 'read' && await hasTape(picture.orders, 'READ', 54)) {
          throw new Error(`${place}: READ after ${kind}`);
        }

        // During a READ you are in his picture and nowhere else.
        if (kind === 'read' && age < pause && picture.shows(yourFur)) {
          throw new Error(`${place}: you stand in front of it`);
        }
        if (age < rest || checked === run.shots.length) continue;
        checked = run.shots.length;
        seen[kind] = (seen[kind] ?? 0) + 1;
        const again = kind === 'read' && shot.did === shot.guess && shot.guess === named;
        if (kind === 'read') named = shot.did === shot.guess ? shot.guess : null;
        await checkShot(place, kind, picture, { ...shot, again });
      }
      passTime(page, 1.5);
    }
    same([seen.test, page.game.errors], [15, 0]);
    for (const kind of ['read', 'unread', 'none']) if (!(seen[kind] > 5)) throw new Error(`Only ${seen[kind]} ${kind}`);
    page.frameElement.remove();
  },

  async 'The last key pressed wins'() {
    const page = await openPage();
    startRun(page);
    const keys = [];
    const now = () => {
      passTime(page, 1 / 60);
      keys.push(page.game.run.key);
    };
    const changes = [
      ['ArrowRight', true], ['ArrowLeft', true], ['ArrowLeft', false], ['ArrowRight', false],
      ['KeyA', true], ['KeyD', true], ['KeyA', false], ['KeyD', false], ['KeyW', true],
    ];
    release(page);
    for (const [code, down] of changes) {
      press(page, code, down);
      now();
    }

    // A key that goes up in another window would stay down here for ever.
    press(page, 'ArrowLeft');
    now();
    page.dispatchEvent(new page.Event('blur'));
    now();

    // The focus is back and the key still down. Then it counts again, and one that went up unseen can go down again.
    press(page, 'ArrowLeft', true, { repeat: true });
    now();
    press(page, 'ArrowLeft');
    press(page, 'ArrowRight');
    press(page, 'ArrowLeft');
    now();
    same(keys, [1, -1, 1, 0, -1, 1, 1, 0, 0, -1, 0, -1, -1]);
    page.frameElement.remove();
  },

  async 'Only the four keys start a run, and they do nothing else'() {
    const page = await openPage();
    const button = page.document.querySelector('#slow');
    const others = [
      ['Space'], ['KeyA', { ctrlKey: true }], ['KeyD', { metaKey: true }], ['KeyA', { altKey: true }],
      ['ArrowLeft', { repeat: true }],
    ];
    for (const [code, more] of others) {
      press(page, code, true, more);
      passTime(page, 0.05);
      same([code, page.game.screen], [code, 'show']);
    }

    // Otherwise the space bar would switch "Slower" in the middle of the run, and the arrows would scroll the page.
    button.focus();
    const { defaultPrevented } = press(page, 'ArrowRight');
    same([defaultPrevented, page.game.screen, page.document.activeElement === button], [true, 'count', false]);
    page.frameElement.remove();
  },

  async 'An error or a long wait does no harm to a run'() {
    const page = await openPage();
    startRun(page);
    passTime(page, 1);
    const { run } = page.game;

    // The browser asks for no pictures while the tab is hidden.
    const before = run.time;
    page.nextPicture(3600);
    if (run.time - before > 0.06) throw new Error(`The run goes on ${run.time - before} s after an hour`);

    page.drawn.push = () => { throw new Error('One picture goes wrong on purpose'); };
    passTime(page, 0.05);
    delete page.drawn.push;
    const { orders } = passTime(page, 0.05);
    same([page.game.errors, orders.length > 100], [1, true]);

    // Without sound the run goes on.
    if (!noSound) page.sound.createGain = () => { throw new Error('No sound any more'); };
    passTime(page, 5);
    same([page.game.errors, page.game.screen], [1, 'run']);
    page.frameElement.remove();
  },

  async 'Whoever walks away gets the show back'() {
    const page = await openPage();
    startRun(page);
    release(page);
    const { scene } = page.game;
    let seconds = 0;
    while (page.game.screen !== 'show' && seconds < 20) {
      const asks = passTime(page, 0.05).words.includes('Still there?');
      seconds += 0.05;

      // While he holds up a READ he has no hand for a sign, and the sign needs a moment to open.
      if (seconds > 10.2 && seconds < 14.9 && !asks && scene.landed?.kind !== 'read') {
        throw new Error(`He doesn't ask after ${seconds.toFixed(2)} s`);
      }
      if (seconds < 9.9 && asks) throw new Error(`He asks after ${seconds.toFixed(2)} s`);
    }
    if (Math.abs(seconds - 15) > 0.1) throw new Error(`The show is back after ${seconds.toFixed(2)} s`);
    await isDropped(page, scene.run);
    same([page.game.screen, page.game.run, page.game.scene], ['show', null, null]);

    // The points stay longer, because somebody may be reading them, also somebody who stood still at the end.
    startRun(page);
    while (page.game.screen !== 'card') {
      if (page.game.run.time > 37) release(page);
      passTime(page, 0.05);
    }
    await isDropped(page, page.game.run);
    passTime(page, 24.9);
    same(page.game.screen, 'card');
    passTime(page, 0.2);
    same([page.game.screen, page.game.errors], ['show', 0]);

    // Something may lie on a key.
    startRun(page);
    while (page.game.screen !== 'card') passTime(page, 0.05);
    passTime(page, 89.9);
    same(page.game.screen, 'card');
    passTime(page, 0.2);
    same(page.game.screen, 'show');
    page.frameElement.remove();
  },

  async '"Slower" makes all of it slower'() {
    const { numbers, recorded } = await rulesAndRuns();
    const { play } = await sounds();
    const page = await openPage();
    const button = page.document.querySelector('#slow');
    button.click();
    same([page.game.slow, button.getAttribute('aria-pressed')], [true, 'true']);
    startRun(page);
    const { run, scene } = page.game;
    passTime(page, 1);
    if (Math.abs(run.time - (0.7 - 2.4)) > 0.02) throw new Error(`After a second it is ${run.time}`);
    let notes;
    while (scene.reads === 0) {
      holdAsRecorded(page, recorded[37]);
      const open = run.shot;
      ({ notes } = passTime(page, 0.02));
      if (run.shot && !open) {
        sameSounds('warning', notes, warningSounds(run, numbers, 1 / 0.7).flatMap(sound => play(...sound)));
      }
    }
    while (page.game.screen === 'look back') ({ notes } = passTime(page, 0.02));
    sameSounds('READ', notes, soundsOf(run.shots.at(-1), 1 / 0.7).flatMap(sound => play(...sound)));

    // 0.9 is made of more strokes than 1.3, and the words behind it are the same.
    const strokes = passTime(page, 0.5).orders.filter(({ values: [value] }) => value === orange);
    same(strokes.filter(({ name }) => name === 'strokeStyle').length, 42);
    release(page);
    passTime(page, 15.1);
    same([page.game.screen, page.game.slow, button.getAttribute('aria-pressed')], ['show', false, 'false']);

    // With people waiting the show doesn't come back between two runs.
    button.click();
    startRun(page);
    while (page.game.screen !== 'card') passTime(page, 0.05);
    passTime(page, 1.5);
    startRun(page);
    same([page.game.screen, page.game.slow], ['count', false]);
    page.frameElement.remove();
  },

  async 'The first READ comes once more, from the side of the line'() {
    const { rules: { newRun, step, drop }, numbers, recorded } = await rulesAndRuns();
    const { play } = await sounds();
    const page = await openPage();
    for (const [file, slow] of [[recorded[12], true], [recorded[37], false]]) {
      // The button for it is only on the title, and there it is at first and after a slow run.
      if (slow) page.document.querySelector('#slow').click();
      const pace = slow ? 0.7 : 1;
      page.sent.length = 0;
      startRun(page);
      const { run, scene } = page.game;
      let times = 0;
      while (page.game.screen !== 'card') {
        holdAsRecorded(page, file);
        const { notes } = passTime(page, 1 / 60);
        if (page.game.screen !== 'look back') continue;
        times++;
        const shot = run.shots.at(-1);
        const place = `${file.name}, shot ${run.shots.length}`;
        same([place, kindOf(shot), scene.reads], [place, 'read', 1]);
        const warning = warningSounds({ shot, shots: run.shots.slice(0, -1) }, numbers, 1 / pace);
        sameSounds(`${place}, the warning`, notes, warning.flatMap(sound => play(...sound)));
        await checkLookBack(page, place, shot, slow ? '1.3' : '0.9', numbers.wait / pace);
        const landing = soundsOf(shot, scene.landed.pause / numbers.pause / pace);
        sameSounds(`${place}, after it`, page.lastPicture.notes, landing.flatMap(sound => play(...sound)));

        // Since the look back another key is down.
        passTime(page, 1 / 60);
        same([place, run.key], [place, -1]);
      }
      same([file.name, times, page.game.errors], [file.name, 1, 0]);

      // The keys it has told the line are those of the run. So a run without a look back ends with the same points.
      const again = newRun(-2.4);
      for (const key of page.sent.flatMap(({ keys }) => keys ?? [])) step(again, key);
      same([file.name, again.over, again.points, again.time], [file.name, true, run.points, run.time]);
      drop(again);
      release(page);
      passTime(page, 25.1);
      same(page.game.screen, 'show');
    }

    // The unseen run while loading, and two for each run: its own and that of the look back.
    same(page.runs.length, 5);
    for (const run of page.runs) await isDropped(page, run);
    page.frameElement.remove();
  },

  async 'The line sees the same run, in words of its own'() {
    const { numbers, recorded } = await rulesAndRuns();
    const player = await openPage();
    const line = await openPage('index.html?line');
    const button = line.document.querySelector('#slow');
    const { words } = passTime(line, 0.05);
    same([words.at(-1), line.look.drawnKeys(), button.checkVisibility()], ["Who's next?", [], false]);
    onlyForTheLine('the show', words);

    startRun(player);
    let asked = false;
    const seen = new Set();
    while (player.game.screen !== 'card') {
      // Somebody stands still for a while, so that he asks whether they are still there.
      const rests = player.game.run.time > 20 && !asked;
      asked ||= rests && player.game.scene.alone > 11;
      if (!rests) holdAsRecorded(player, recorded[12]);
      else if (asked) press(player, codes[1]);
      else release(player);
      const [, picture] = passTogether([player, line], 0.05);
      const { run } = line.game;
      const place = `${line.game.screen}, ${run.time.toFixed(2)} s`;
      sameRun(place, player, line, picture);
      onlyForTheLine(place, picture.words);
      if (line.game.screen === 'card') break;
      seen.add(await checkWordsOfTheLine(place, picture, line.game, numbers));
    }
    same([...seen].sort(), ['He learns', 'count', 'right', 'tests']);
    same([line.sound, line.game.errors, player.game.errors], [undefined, 0, 0]);
    await isDropped(line, line.game.run);

    // Whoever gets everything in the right order has nothing to ask for again.
    same(line.sent.filter(({ hello }) => hello).length, 1);
    player.frameElement.remove();
    line.frameElement.remove();
  },

  async 'The second window joins at any moment'() {
    const { recorded } = await rulesAndRuns();
    const player = await openPage();
    player.document.querySelector('#slow').click();
    const moments = {
      '12 seconds into a slow run': ({ run }) => run.time >= 12,
      'in the count': ({ run }) => run.time >= -1.5,
      'in the look back': ({ screen }) => screen === 'look back',
      'on the card': ({ screen }) => screen === 'card',
    };
    for (const [when, isNow] of Object.entries(moments)) {
      startRun(player);
      while (!isNow(player.game)) {
        holdAsRecorded(player, recorded[12]);
        passTime(player, 0.05);
      }
      const line = await openPage('index.html?line');
      for (let pictures = 0; pictures < 60; pictures++) {
        holdAsRecorded(player, recorded[12]);
        const [, picture] = passTogether([player, line], 0.05);
        sameRun(`${when}, picture ${pictures}`, player, line, picture);
      }
      same([when, line.game.errors, line.game.slow], [when, 0, when.includes('slow')]);
      line.frameElement.remove();
      while (player.game.screen !== 'card') {
        holdAsRecorded(player, recorded[12]);
        passTime(player, 0.05);
      }
      passTime(player, 1.5);
    }
    same(player.game.errors, 0);
    player.frameElement.remove();
  },

  async 'The second window goes home by itself and follows the next run'() {
    const line = await openPage('index.html?line');
    const first = await openPage();
    startRun(first);
    passTogether([first, line], 6);
    const { run } = line.game;
    same([line.game.screen, run.time], ['run', first.game.run.time]);
    first.frameElement.remove();
    passTime(line, 2.8);
    same(line.game.screen, 'run');

    // Another window for the line is no player.
    new line.BroadcastChannel('unreadable').postMessage({ here: {} });
    passTime(line, 0.3);
    same([line.game.screen, line.game.run, line.game.scene], ['show', null, null]);
    await isDropped(line, run);

    // The next one. A window that is hidden gets its messages, but no pictures.
    const player = await openPage();
    startRun(player);
    passTogether([player, line], 1);
    passTime(player, 5);
    line.nextPicture(3600);
    same(line.game.screen, 'run');
    sameRun('after an hour', player, line, passTogether([player, line], 0.05)[1]);

    // And the other way round: the player's window is hidden for a while and comes back.
    passTime(line, 4);
    same(line.game.screen, 'show');
    sameRun('the player is back', player, line, passTogether([player, line], 0.1)[1]);

    // A real message takes a moment, and more keys come before the answer does.
    passTime(line, 4);
    line.sent.length = 0;
    onTheWay = [];
    for (let pictures = 0; pictures < 3; pictures++) passTime(player, 0.05);
    while (onTheWay.length) onTheWay.shift()();
    onTheWay = null;
    same(line.sent.filter(({ hello }) => hello).length, 1);
    sameRun('after one hello', player, line, passTogether([player, line], 0.05)[1]);

    // Nobody presses a key on the card, and nothing happens there. It still isn't silent.
    while (player.game.screen !== 'card') passTogether([player, line], 0.05);
    release(player);
    passTogether([player, line], 10);
    same(line.game.screen, 'card');
    passTime(line, 4);
    passTogether([player, line], 1.1);
    same([line.game.screen, line.game.run.points], ['card', player.game.run.points]);
    passTogether([player, line], 15);
    same([player.game.screen, line.game.screen], ['show', 'show']);

    // Whoever walks away takes the line's picture along at once.
    startRun(player);
    release(player);
    let pictures = 0;
    for (; player.game.screen !== 'show' && pictures < 400; pictures++) passTogether([player, line], 0.05);
    same([line.game.screen, line.game.run, line.game.errors, player.game.errors], ['show', null, 0, 0]);
    player.frameElement.remove();
    line.frameElement.remove();
  },

  async 'Keys work whichever window was clicked last'() {
    const player = await openPage();
    const line = await openPage('index.html?line');
    const keys = [];
    const now = () => {
      passTogether([player, line], 1 / 60, 1 / 60);
      keys.push(player.game.run.key);
    };
    const leaves = (page, how = 'blur') => page.dispatchEvent(new page.Event(how));
    const again = { repeat: true };

    // None of these starts a run.
    for (const [code, more] of [['Space'], ['ArrowLeft', again], ['KeyA', { ctrlKey: true }]]) {
      press(line, code, true, more);
      press(line, code, false);
      passTogether([player, line], 0.05);
      same([code, player.game.screen], [code, 'show']);
    }
    const told = line.sent.filter(({ key }) => key);
    same(told.map(({ key, down }) => [key, down]).slice(0, 2), [['Space', true], ['Space', false]]);

    // The line's window never plays anything, so the player's has to wake up for a key over there. A browser only lets
    // it do that if somebody has pressed a key in it before.
    player.pressed = true;
    const { defaultPrevented } = press(line, 'ArrowRight');
    const { notes } = passTime(player, 0.1);
    if (!noSound && !notes.length) throw new Error('No beep');
    passTogether([player, line], 0.05);
    same([defaultPrevented, player.game.screen, line.game.screen], [true, 'count', 'count']);
    now();
    press(player, 'ArrowLeft');
    now();
    press(player, 'ArrowLeft', false);
    now();
    press(line, 'ArrowRight', false);
    now();
    same(keys.splice(0), [1, -1, 1, 0]);

    // Somebody clicks into the other window while a key is down. The repeats and the key up arrive there.
    for (const [from, to] of [[player, line], [line, player]]) {
      press(from, 'ArrowRight');
      now();
      leaves(from);
      now();
      press(to, 'ArrowRight', true, again);
      now();
      press(to, 'ArrowRight', true, again);
      now();
      press(to, 'ArrowRight', false);
      now();
      same(keys.splice(0), [1, 0, 1, 1, 0]);

      // Or into something else altogether, or closes the window.
      for (const how of ['blur', 'pagehide']) {
        press(to, 'ArrowLeft');
        now();
        leaves(to, how);
        now();
      }
      same(keys.splice(0), [-1, 0, -1, 0]);
    }

    // A key over there counts as being there.
    for (let times = 0; times < 2; times++) {
      passTogether([player, line], 9);
      press(line, 'ArrowLeft');
      press(line, 'ArrowLeft', false);
    }
    passTogether([player, line], 9);
    same(['show', 'card'].includes(player.game.screen), false);
    same([player.game.errors, line.game.errors], [0, 0]);
    player.frameElement.remove();
    line.frameElement.remove();
  },

  async 'The second window says once a second how it is doing'() {
    const player = await openPage();
    const line = await openPage('index.html?line');
    passTogether([player, line], 3);
    startRun(player);
    const reports = () => line.sent.flatMap(({ here }) => here ?? []);
    const before = reports().length;
    for (let pictures = 0; pictures < 180; pictures++) passTogether([player, line], 1 / 60);
    const smooth = reports().at(-1);
    same([reports().length - before, smooth.late, smooth.errors], [3, 0, 0]);
    if (smooth.pictures < 120 || smooth.pictures > 180) throw new Error(`${smooth.pictures} pictures in 3 s`);
    if (!(smooth.memory > 10 && smooth.memory < 4000)) throw new Error(`${smooth.memory} MB`);

    // One picture comes late, and one thing goes wrong.
    line.nextPicture(0.2);
    line.reportError(new Error('One error in the second window on purpose'));
    const afterASecond = () => {
      for (let pictures = 0; pictures < 60; pictures++) passTogether([player, line], 1 / 60);
      const { late, slowest, errors } = reports().at(-1);
      return [late, Math.round(slowest), errors];
    };
    same(afterASecond(), [1, 200, 1]);

    // Nobody saw the gap while this window was minimised and the run went on. The next one counts again.
    passTime(player, 0.05);
    for (const hidden of [true, false]) {
      Object.defineProperty(line.document, 'hidden', { configurable: true, value: hidden });
      line.document.dispatchEvent(new line.Event('visibilitychange'));
    }
    line.nextPicture(60);
    same(afterASecond(), [1, 200, 1]);
    line.nextPicture(0.3);
    same(afterASecond(), [2, 300, 1]);

    // They count anew for each run.
    while (player.game.screen !== 'card') passTogether([player, line], 0.05);
    passTogether([player, line], 1.5);
    startRun(player);
    passTogether([player, line], 1.05, 1 / 60);
    if (reports().at(-1).pictures > 70) throw new Error('It still counts those of the run before');
    player.frameElement.remove();
    line.frameElement.remove();
  },

  async 'A whole run sounds clean'() {
    if (noSound) return noSound;
    const { recorded } = await rulesAndRuns();
    const page = await openPage();
    startRun(page);
    while (page.game.screen !== 'card') {
      holdAsRecorded(page, recorded[37]);
      passTime(page, 0.05);
    }
    const heard = (await page.sound.startRendering()).getChannelData(0);
    const peak = heard.reduce((most, value) => Math.max(most, Math.abs(value)), 0);

    // Above 1 the speakers crackle. Firefox plays all of it more softly than Chrome, but not like nothing at all.
    if (!(peak > 0.2 && peak < 1)) throw new Error(`The loudest moment is ${peak.toFixed(3)}`);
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
      // The second window is the same page, and the service worker gives every window index.html.
      if (/service-worker(-assets)?\.js$|\?(check|line)$/.test(name)) continue;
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
 * Puts things in the place of the browser's own, so that the checks see what a page does: a canvas that paints nothing
 * and sound that nobody hears. Both write down what they are asked for.
 */
function standIns(page) {
  standInCanvas(page);
  standInSound(page);
}

/** Places and the width of words are the real ones. */
function standInCanvas(page) {
  page.drawn = [];
  const pen = page.CanvasRenderingContext2D.prototype;
  const { getTransform } = pen;
  const paints = /^(fill|stroke|drawImage)/;
  const names = new WeakMap();

  // What was drawn on each of the kept copies. A copy is called after that, so two pages give it the same name.
  const contents = new WeakMap();
  const inWord = value => {
    if (typeof value !== 'object') return value;
    if (!names.has(value)) names.set(value, `image ${shortFor(inWords(contents.get(value) ?? []))}`);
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
    const { canvas } = context;
    const at = paints.test(name) ? getTransform.call(context) : null;
    const order = { canvas, name, values: values.map(inWord), at };
    if (name === 'drawImage') order.copied = contents.get(values[0]);
    page.drawn.push(order);
    if (canvas.isConnected) return;
    if (!contents.has(canvas)) contents.set(canvas, []);
    contents.get(canvas).push(order);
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

/** A short number for a long text. */
function shortFor(text) {
  let number = 0;
  for (let i = 0; i < text.length; i++) number = number * 31 + text.charCodeAt(i) | 0;
  return number;
}

/** It goes by the clock of the page, and what it was asked to play can be worked out afterwards. */
function standInSound(page) {
  page.played = [];
  if (noSound) return;
  const now = () => page.seconds ?? 0;

  // Times count from the moment in which a sound is asked for. Otherwise no two would be the same.
  const timeAt = name => /^(start|stop|cancel)/.test(name) ? 0 : name.endsWith('AtTime') ? 1 : -1;
  const write = (name, values) => page.played.push([name, ...values.map((value, i) => {
    if (i === timeAt(name) && value !== undefined) return Number((value - now()).toFixed(6));
    return typeof value === 'object' ? value?.constructor.name : value;
  })]);

  // Everything that can be asked of any part of a sound, or he could be heard on the left when he is sure.
  const nodes = Object.getOwnPropertyNames(page).filter(name => name.endsWith('Node')).map(name => page[name]);
  const ofSound = nodes.filter(({ prototype }) => prototype instanceof page.AudioNode);
  for (const { prototype } of [page.BaseAudioContext, page.AudioNode, page.AudioParam, ...ofSound]) {
    for (const [name, { get, set, value }] of Object.entries(Object.getOwnPropertyDescriptors(prototype))) {
      if (set) {
        Object.defineProperty(prototype, name, {
          get,
          set(given) {
            write(name, [given]);
            set.call(this, given);
          },
        });
      } else if (typeof value === 'function' && name !== 'constructor') {
        prototype[name] = function (...values) {
          write(name, values);
          return value.apply(this, values);
        };
      }
    }
  }

  page.AudioContext = function () {
    const sound = new page.OfflineAudioContext(1, 60 * 48_000, 48_000);

    let awake = Infinity;
    Object.defineProperties(sound, {
      currentTime: { get: now },
      state: { get: () => now() >= awake ? 'running' : 'suspended' },
      resume: {
        async value() {
          // In a browser nothing sounds before the first key, and waking up takes a few hundredths of a second.
          if (page === window) awake = 0;
          else if (page.pressed) awake = Math.min(awake, now() + 0.03);
        },
      },
    });
    return page.sound = sound;
  };
}

/** Every channel that a page in a frame has opened. */
const channels = [];

/** A list for the messages while a check holds them up, as on a real channel. Otherwise they arrive at once. */
let onTheWay = null;

/** It delivers at once, and only to pages in frames. Otherwise a game in a window next to this one would listen in. */
function standInChannel(page) {
  page.sent = [];
  page.BroadcastChannel = class extends page.EventTarget {
    constructor(name) {
      super();
      this.name = name;
      channels.push({ page, channel: this });
    }

    postMessage(message) {
      page.sent.push(page.structuredClone(message));
      for (const { page: other, channel } of channels) {
        if (channel === this || channel.name !== this.name || other.closed) continue;
        const data = other.structuredClone(message);
        const arrive = () => channel.dispatchEvent(new other.MessageEvent('message', { data }));
        if (onTheWay) onTheWay.push(arrive);
        else arrive();
      }
    }
  };
}

/** Every run that a page has asked C# for, also those that window.game doesn't show. */
function rememberRuns(page) {
  page.runs = [];
  const { set } = page.WeakMap.prototype;
  page.WeakMap.prototype.set = function (key, value) {
    // This is how rules.js remembers the number of a run.
    if (key.shots) page.runs.push(key);
    return set.call(this, key, value);
  };
}

/** The time of the page goes on only when a check says so. */
function standInClock(page) {
  let waiting = [];
  page.seconds = 0;
  page.requestAnimationFrame = draw => waiting.push(draw);
  page.nextPicture = seconds => {
    page.seconds += seconds;
    const draws = waiting;
    waiting = [];
    for (const draw of draws) {
      try {
        draw(page.seconds * 1000);
      } catch (error) {
        // The browser too tells the page about it and goes on.
        page.reportError(error);
      }
    }
  };
}

/**
 * The page as a visitor opens it, in a frame. It is there as soon as its first screen is. C# may still be starting, and
 * what it is made of can be held back until a check lets it come.
 */
async function openFrame(address, rulesCome) {
  const frame = document.createElement('iframe');
  Object.assign(frame, { src: address, width: 1280, height: 720 });
  let page;

  // The first script of index.html calls this, before anything else of the page runs.
  window.standIns = opened => {
    page = opened;
    standIns(page);
    standInClock(page);
    standInChannel(page);
    rememberRuns(page);

    // Its own copy of each module, the one that the page uses.
    page.use = file => page.eval(`import('./${file}')`);
    if (!rulesCome) return;
    const { fetch } = page;
    page.fetch = async (...asked) => {
      await rulesCome;
      return fetch.apply(page, asked);
    };
  };
  document.body.append(frame);

  // The page itself has no timer, but without one here a page that never starts would hold up all checks.
  for (let tries = 0; !page?.game?.screen; tries++) {
    if (tries === 600) throw new Error(page ? 'It has no screen after a minute' : 'It never called standIns');
    await new Promise(done => setTimeout(done, 100));
  }
  return page;
}

/** The same, and the rules are there. With ?line it is the window for the people in line. */
async function openPage(address = 'index.html') {
  const page = await openFrame(address);
  page.look = await page.use('look.js');
  await (await page.use('rules.js')).ready();
  passTime(page, 0.05);
  return page;
}

/** Lets time pass on a page, 0.05 s per picture at most. Gives back the last picture, and all notes since the first. */
function passTime(page, seconds) {
  page.played.length = 0;
  for (let left = seconds; left > 1e-9; left -= 0.05) {
    page.drawn.length = 0;
    page.nextPicture(Math.min(left, 0.05));
  }
  const orders = page.drawn.filter(({ canvas }) => canvas.isConnected);
  return {
    orders,
    notes: [...page.played],
    words: orders.filter(({ name }) => name === 'fillText').map(({ values: [word] }) => word),
    shows: colour => orders.some(({ values: [value] }) => value === colour),
  };
}

/** The same time on two pages, in turn. Gives back the last picture of each. */
function passTogether(pages, seconds, atMost = 0.05) {
  let pictures;
  for (let left = seconds; left > 1e-9; left -= atMost) {
    pictures = pages.map(page => passTime(page, Math.min(left, atMost)));
  }
  return pictures;
}

/** All that reaches the player in this time: the last picture, every sound, and the page around it. */
function playersSide(page, seconds) {
  const { orders, notes } = passTime(page, seconds);
  return `${inWords(orders)} ${JSON.stringify(notes)} ${pageInWords(page)} ${page.game.errors}`;
}

/** Everything in the page that a player could see or hear read out. The build comes when the network wants it to. */
function pageInWords({ document: { documentElement } }) {
  const copy = documentElement.cloneNode(true);
  copy.querySelector('#offline').remove();
  return copy.outerHTML;
}

/** The same moment as the line sees it. */
function pictureOfTheLine(page) {
  page.drawn.length = 0;
  page.look.drawRun(page.game.scene, 'line', { pace: page.game.slow ? 0.7 : 1 });
  return page.drawn.filter(({ canvas }) => canvas.isConnected);
}

const codes = { '-1': 'ArrowLeft', 1: 'ArrowRight' };

/** Somebody presses a key, or lets go of it. */
function press(page, code, down = true, more = {}) {
  const type = down ? 'keydown' : 'keyup';
  const event = new page.KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...more });
  page.pressed = true;
  (page.document.activeElement ?? page.document.body).dispatchEvent(event);
  if (code === codes[-1] || code === codes[1]) page.held = down ? code : null;
  return event;
}

function release(page) {
  if (page.held) press(page, page.held, false);
}

/** Starts a run with the right arrow key, and keeps it down. */
function startRun(page) {
  release(page);
  press(page, codes[1]);
  if (!page.game.run) throw new Error(`No run after a key on ${page.game.screen}`);
  page.startsAt = page.game.run.x;
}

/** The line stands where the player stands. Only during the look back it doesn't know yet that the shot has landed. */
function sameRun(place, player, line, picture) {
  const { screen, run, slow, night } = player.game;
  if (screen === 'look back') {
    const { shots, shot } = line.game.run;
    const sameButForTheShot = ['run', run.shots.length - 1, run.shots.at(-1).time];
    same([place, line.game.screen, shots.length, shot?.time], [place, ...sameButForTheShot]);
    return;
  }
  const inNumbers = ({ time, x, key, points, shots }) => [place, time, x, key, points, shots.length];
  same([...inNumbers(line.game.run), line.game.slow, line.game.night], [...inNumbers(run), slow, night]);
  same([place, line.game.screen], [place, screen]);
  if (screen === 'card') return;
  const [seen, wanted] = [picture.orders, pictureOfTheLine(player)].map(inWords);
  if (seen !== wanted) throw new Error(`${place}: another picture. ${firstDifference(seen, wanted)}`);
}

/** What he says to the player, and how to play. */
function onlyForTheLine(place, words) {
  const forThePlayer = /^(Test shots|Get out|Good shoot|So does|The less|Last ten|Still there|Press|Hold)|Let go/;
  const strange = words.filter(word => forThePlayer.test(word));
  if (strange.length) throw new Error(`${place}: the line reads ${strange.join(' ')}`);
}

/** How good his guesses are, counted once more from the shots. Gives back which part of the run it was. */
async function checkWordsOfTheLine(place, { orders, words }, { screen, run, scene }, { tests }) {
  const landed = scene.landed;
  const ofTheLine = /^(Warm-up|You see|The player|He's|\d+ of \d+)/;
  const said = words.filter(word => ofTheLine.test(word));
  if (run.shots.length < tests) {
    same([place, ...said], [place, 'Warm-up']);
    // The 1 stays on his sign while it closes.
    const digit = run.time < 0.06 ? Math.max(Math.ceil(run.time / -0.8), 1) : 0;
    if (digit && !await hasTape(orders, `${digit}`, 108)) throw new Error(`${place}: no ${digit}`);
    return screen === 'count' ? 'count' : 'tests';
  }

  // A READ counts as soon as the word is on the picture, and that comes sooner in a short pause.
  if (landed?.kind === 'read' && landed.age < landed.pause) return 'right';
  const sure = run.shots.filter(shot => shot.sure);
  const howGood = ["He's right", `${sure.filter(({ hit }) => hit).length} of ${sure.length}`];
  const wanted = ['You see his guess.', "The player can't.", ...sure.length ? howGood : ["He's learning..."]];
  same([place, ...said], [place, ...wanted]);
  return sure.length ? 'right' : 'He learns';
}

/** From its first picture to the first one after it. His photo stands there before you do. */
async function checkLookBack(page, place, shot, howLongAgo, wait) {
  const { scene, run } = page.game;
  const still = JSON.stringify([run.time, scene.clock, scene.landed.age]);
  let seconds = 1 / 60;
  let fromHisPicture;
  for (let picture = passTime(page, 1e-6); page.game.screen === 'look back'; seconds += 1 / 60) {
    const { orders, words, notes } = picture;
    const points = Math.round(scene.points).toLocaleString('en-US');
    same([place, ...words], [place, points, `${howLongAgo} seconds`, 'earlier']);
    if (await hasTape(orders, 'READ', 54)) throw new Error(`${place}: READ too early`);
    same([place, JSON.stringify([run.time, scene.clock, scene.landed.age])], [place, still]);
    if (notes.length) throw new Error(`${place}: something is heard after ${seconds} s`);
    if (!picture.shows(yourFur)) throw new Error(`${place}: you aren't there`);

    // It needs a moment to stand up, and grows a little at the half.
    if (seconds > wait * 0.7) {
      const photos = photosIn(orders);
      const colours = JSON.stringify(allIn(photos[0]?.copied ?? []).map(({ values }) => values));
      same([place, photos.length, colours.includes(lightFace)], [place, 1, true]);

      // The ring is where your feet are.
      const ring = orders.find(({ name, values: [, y] }) => name === 'ellipse' && y === 746);
      fromHisPicture = ring.values[0] - photos[0].middle;
    }

    // What is pressed now changes nothing in it.
    release(page);
    press(page, codes[seconds > 0.3 ? -1 : 1]);
    picture = page.lastPicture = passTime(page, 1 / 60);
  }
  if (Math.abs(seconds - wait) > 0.03) throw new Error(`${place}: it takes ${seconds} s`);

  // You end up where you were when the shot landed, but for the last steps.
  const wanted = (shot.end - shot.aim) * 0.92;
  const off = Math.abs(fromHisPicture - wanted);
  if (!(off < 12)) throw new Error(`${place}: you stand ${off} from where you were`);
  if (shot !== run.shots.at(-1)) throw new Error(`${place}: another shot has landed`);
}

/** C# would keep every run of the day. */
async function isDropped(page, run) {
  const { step } = await page.use('rules.js');
  try {
    step(run, 0);
  } catch {
    return;
  }
  throw new Error('C# still has a run that is over');
}

/** The key of a recorded run that belongs to the next step. */
function holdAsRecorded(page, file) {
  const { run, scene } = page.game;
  if (run.time < 0) return;

  // The scene counts every step, also those in which the run stands still. Here the count has been before them.
  const number = Math.round((scene.clock - 2.4) * 120) + 1;
  const code = codes[keyAt(file, Math.max(number, 1))] ?? null;
  if (code === (page.held ?? null)) return;
  release(page);
  if (code) press(page, code);
}

/** WebKit on Windows can't make any. There the game stays silent, and no note may be expected. */
const noSound = !window.OfflineAudioContext && 'this browser has no sound';

/** The sounds as this window plays them, to compare with. Each play gives back its notes. */
async function sounds() {
  const look = await import('./look.js');
  look.wakeSound();
  return {
    play(name, ...values) {
      window.played.length = 0;
      if (!look.play(name, ...values) && !noSound) throw new Error(`It doesn't play ${name}`);
      return [...window.played];
    },
  };
}

function sameSounds(place, notes, wanted) {
  const inOrder = list => list.map(note => JSON.stringify(note)).sort().join('\n');
  if (inOrder(notes) === inOrder(wanted)) return;
  throw new Error(`${place}: ${notes.length} orders for sound instead of ${wanted.length}, or others`);
}

/** What a warning sounds like. Whether he is sure is not in it. */
function warningSounds({ shot, shots }, { wait, length, tests }, slower = 1) {
  const lastTen = shots.length >= tests && shot.time + wait > length - 10;
  return [['warn', slower], ['bar', shots.length, slower, lastTen]];
}

function soundsOf(shot, pause) {
  const unexpected = Math.min(Math.max((shot.points - 75) / 125, 0), 1);
  return {
    test: [['shot']],
    read: [['shot'], ['read', pause]],
    unread: [['shot'], ['away', unexpected], ['unread']],
    none: [['click']],
  }[kindOf(shot)];
}

/** 'none' if he took no picture. After the test shots a picture with you in it is a READ, and one without you isn't. */
function kindOf({ fired, test, hit }) {
  if (!fired) return 'none';
  if (test) return 'test';
  return hit ? 'read' : 'unread';
}

const orange = '#FF6A00';
const yourFur = '#4A2112';

/** Only on a sharp photo is his face so light, and only on a blurry one so dark. */
const lightFace = '#EDECE8';
const darkFace = '#55535A';

/** While the ring runs: it closes in around your feet, and his sign says what belongs to this shot. */
function checkWarning(place, { orders, words }, { run, scene }, { wait, length, tests }) {
  const warned = run.time - run.shot.time;
  const you = 800 + (run.x - scene.view) * 0.92;
  const width = 56 + 170 * (1 - warned / wait);
  const ring = orders.find(({ name, values: [x, y, w] }) => {
    return name === 'ellipse' && y === 746 && Math.abs(x - you) < 0.01 && w > width - 1 && w < width + 41;
  });
  if (!ring) throw new Error(`${place}: no ring at your feet`);

  // A sign needs a moment to open or to close.
  if (warned < 0.3) return;
  const number = run.shots.length;
  const pink = number >= tests && run.shot.time + wait <= length - 10;
  const wanted = {
    'Test shots.': number === 0,
    "Good shooters aim where you'll be.": pink && number < tests + 2,
    'The less he expects it, the more it pays.': pink && (number === tests + 5 || number === tests + 6),
  };
  same([place, ...Object.keys(wanted).map(line => words.includes(line))], [place, ...Object.values(wanted)]);
}

const moves = {
  on: { did: ['You ran.', 'You ran on.'], bet: ['run', 'run on'] },
  stop: { did: ['You stayed.', 'You stopped.'], bet: ['stay', 'stop'] },
  back: { did: ['You turned.', 'You turned.'], bet: ['turn back', 'turn back'] },
};

/** What has to stand there after a shot, worked out once more from what the rules say about it. */
async function checkShot(place, kind, { orders, words }, shot) {
  const { did, guess, where, moving, late, chance, points, again } = shot;
  const fitting = list => list[moving ? 1 : 0];
  const almost = where === guess ? 'He almost had you.' : `He almost bet you'd ${fitting(moves[guess].bet)}.`;
  const ofRead = late ? 'Too late.' : 'There you are.';
  const wanted = {
    test: [],
    read: [did === guess ? fitting(moves[did].did) : ofRead, ...again ? ['Again.'] : []],
    unread: [`He bet you'd ${fitting(moves[guess].bet)}.`, `+${points}`],
    none: [chance[guess] < 0.4 ? "He wasn't sure." : almost, `+${points}`],
  }[kind];
  const aboutShots = /^(He (bet|almost|wasn't)|You (ran|stay|stop|turned)|Too late|There you|Again|\+)/;
  same([place, kind, ...words.filter(word => aboutShots.test(word)).sort()], [place, kind, ...wanted.sort()]);

  const isRead = await hasTape(orders, 'READ', 54);
  const digits = orders.some(({ values: [value] }) => value === orange);
  same([place, kind, isRead, digits], [place, kind, kind === 'read', kind === 'read']);

  // The photos on the line are small ones.
  const large = photosIn(orders);
  same([place, kind, large.length], [place, kind, kind === 'none' ? 0 : 1]);
  const colours = JSON.stringify(allIn(large[0]?.copied ?? []).map(({ values }) => values));
  const faces = [colours.includes(lightFace), colours.includes(darkFace)];
  const hit = kind === 'read' || kind === 'test' && shot.hit;
  same([place, kind, ...faces], [place, kind, hit, kind === 'unread']);
}

/** Also what is on a copy that was copied onto this one. */
function allIn(orders) {
  return orders.flatMap(order => order.copied ? [order, ...allIn(order.copied)] : [order]);
}

/** Is this word there in letters of tape? Their torn ends are the same every time. */
async function hasTape(orders, word, h) {
  const name = `${word} ${h}`;
  if (!tapes.has(name)) {
    const { canvas, tape } = await drawing();
    tapes.set(name, tapeIn(ordersFor(canvas, () => tape(word, 0, 0, h))));
  }
  return tapeIn(orders).includes(tapes.get(name));
}

const tapes = new Map();

/** The corners of everything that is filled. A letter that has no size yet isn't there. */
function tapeIn(orders) {
  return orders
    .filter(({ name }) => /^(moveTo|lineTo|fill)$/.test(name))
    .map(({ name, values, at }) => {
      if (name === 'fill') return at.a || at.b ? 'fill' : 'nothing';

      // The last digits depend on where the word stands.
      return values.map(value => value.toFixed(3)).join(' ');
    })
    .join('\n');
}

/** The first orders that are not the same, for whoever has to find the reason. */
function firstDifference(one, other) {
  let i = 0;
  while (one[i] === other[i]) i++;
  return `${one.slice(Math.max(i - 60, 0), i + 60)} and ${other.slice(Math.max(i - 60, 0), i + 60)}`;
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
function photosIn(orders) {
  return orders
    .filter(({ name, values: [, , , w, h] }) => name === 'drawImage' && Math.abs(h / w - 1.34) < 0.01)
    .map(({ canvas, values: [, x, y, w, h], at, copied }) => ({
      width: w * Math.hypot(at.a, at.b) * 1600 / canvas.width,
      middle: (at.a * (x + w / 2) + at.c * (y + h / 2) + at.e) * 1600 / canvas.width,
      copied,
    }))
    .filter(({ width }) => width > 100);
}

function inTenths({ width, middle }) {
  return { width: width.toFixed(1), middle: middle.toFixed(1) };
}

/** In this run he expects something else at every warning, until the shot lands. */
function expectSomethingElse(run) {
  let open = null;
  Object.defineProperty(run, 'shot', {
    get: () => open,
    set(shot) {
      open = shot;
      if (shot) changeHisMind(shot);
    },
  });
}

/** Another guess, sure instead of not sure, other chances, and his picture somewhere else. */
function changeHisMind(shot) {
  const further = 300;
  Object.assign(shot, {
    guess: shot.guess === 'on' ? 'back' : 'on',
    sure: !shot.sure,
    chance: { on: 0.1, stop: 0.3, back: 0.6 },
    middle: { on: shot.middle.on + further, stop: shot.middle.stop + further, back: shot.middle.back + further },
  });

  // Where a test shot lands has nothing to do with a guess, so the player sees that.
  if (!shot.test) Object.assign(shot, { fired: !shot.fired, aim: shot.aim + further });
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
