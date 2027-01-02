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

          // Once more, because the page has chosen another one for this run. And one of the runs is a slow one, and one
          // has less motion, which is drawn in other ways.
          page.look.setNight(night);
          if (file === recorded[12]) page.document.querySelector('#slow').click();
          if (file === recorded[0]) page.document.querySelector('#calm').click();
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
    if (moments < 900) throw new Error(`Only ${moments} moments`);
    for (const page of pages) page.frameElement.remove();
  },

  async 'The title is there before the rules are'() {
    let letRulesCome;
    const page = await openFrame('index.html', { rulesCome: new Promise(done => { letRulesCome = done; }) });
    const look = await page.use('look.js');
    const { words, orders } = passTime(page, 0.5);

    // Only his button is so red, only your fur is so brown, and only the sky is as large as the stage.
    const drawn = inWords(orders);
    const signs = { he: '"#FF1F1F"', you: '"#4A2112"', sky: '0,0,1600,900' };
    const missing = Object.keys(signs).filter(name => !drawn.includes(signs[name]));
    if (missing.length) throw new Error(`Not on the stage: ${missing.join(', ')}`);
    if (!await hasTape(orders, 'UNREADABLE', 104)) throw new Error('The name is missing');
    same(look.drawnKeys().map(({ way }) => way), [-1, 1]);

    // The piece after it needs C#, so the title stays as long as it takes.
    if (!await hasTape(passTime(page, 13).orders, 'UNREADABLE', 104)) throw new Error('After 13 s the title is gone');
    same(page.document.body.dataset.part, 'title');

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

  async 'On the title your legs run forwards, whichever way you go'() {
    const page = await openPage();
    const pushed = { '-1': 0, 1: 0 };
    let before = null;
    for (let pictures = 0; pictures < 350; pictures++) {
      const you = yourFeet(passTime(page, 1 / 60).orders);

      // A foot that stands on the ground stays behind while you go on. The next one comes down in front.
      const standing = you.feet[0].y > you.feet[1].y ? 0 : 1;
      if (before && you.x !== before.x && standing === before.standing) {
        const way = Math.sign(you.x - before.x);
        same([you.x, you.dir], [you.x, way]);
        pushed[way] -= (you.feet[standing].x - you.x - before.feet[standing].x + before.x) * way;
      }
      before = { ...you, standing };
    }

    // Backwards it would be under 0. For a moment the foot that comes down still moves forwards, so this is the sum.
    if (!(pushed[-1] > 60 && pushed[1] > 30)) throw new Error(`The feet push back by ${JSON.stringify(pushed)}`);
    page.frameElement.remove();
  },

  async 'Left alone it shows title, piece and joke, on one night after the other'() {
    const player = await openPage();
    const line = await openPage('index.html?line');

    // The space bar starts nothing. But now the sound is awake, and anything that is played would be noticed.
    press(player, 'Space');
    passTogether([player, line], 0.05);
    const nights = [];
    const parts = [];
    const photos = new Set();
    let apart = 0;
    let trees = null;
    const forests = {};
    const secondsPlayed = () => player.runs.slice(1).reduce((sum, { time }) => sum + time, 0);
    let played = secondsPlayed();
    for (let pictures = 0; pictures < 1200; pictures++) {
      const [picture, lines] = passTogether([player, line], 0.05);
      const place = `after ${(pictures / 20).toFixed(1)} s`;
      same([place, player.game.screen, line.game.screen, picture.notes.length], [place, 'show', 'show', 0]);

      // Both show the same, but for the words.
      const seen = await partOfTheShow(picture);
      const part = seen ?? parts.at(-1)?.part;
      const samePicture = copiesIn(picture) === copiesIn(lines);
      if (!samePicture || seen !== await partOfTheShow(lines)) apart++;
      if (part !== parts.at(-1)?.part) parts.push({ part, pictures: 0 });
      parts.at(-1).pictures++;
      const flashes = player.game.night !== nights.at(-1);
      if (flashes) {
        nights.push(player.game.night);

        // At his flash, 1.8 s into the joke.
        const { part: now, pictures: after } = parts.at(-1);
        if (nights.length > 1) same([place, now, after > 34 && after < 39], [place, 'joke', true]);
      }

      // The trees go along with you and never jump, not even when a piece begins or ends. Only behind his flash, and
      // before the first piece, because C# was still starting when that title came.
      const [forest, nearTrees] = picture.orders.findLast(({ name, values: [, , , w, h] }) => {
        return name === 'drawImage' && w === 1600 && h < 900;
      }).values;
      forests[player.game.night] = forest;
      const jump = Math.abs(nearTrees - (trees ?? nearTrees)) % 1600;
      if (pictures > 130 && !flashes && Math.min(jump, 1600 - jump) > 25) throw new Error(`${place}: the trees jump`);
      trees = nearTrees;

      // All the steps before a piece would take too long for one picture.
      const seconds = secondsPlayed();
      if (seconds - played > 1) throw new Error(`${place}: ${seconds - played} s of a run in one picture`);
      played = seconds;

      // How to play is always there, and the line never reads it.
      same([place, ...player.look.drawnKeys().map(({ way }) => way)], [place, -1, 1]);
      same([place, picture.words.includes('Press'), lines.words.includes("Who's next?")], [place, true, true]);
      onlyForTheLine(place, lines.words);
      const secret = seen === 'piece' ? ['The crowd sees', "You won't."] : [];
      const onlyForThePlayer = ({ words }) => words.filter(word => /^(The crowd|You won)/.test(word));
      same([place, ...onlyForThePlayer(picture)], [place, ...secret]);
      same([place, ...onlyForThePlayer(lines)], [place]);
      if (part !== 'joke') continue;
      const [photo] = photosIn(picture.orders);
      if (photo?.width > 300) photos.add(`${player.game.night} ${wordsOn(photo.copied)}`);
    }
    same(nights, ['cloud9', 'jetbrains', 'home', 'cloud9']);
    same(new Set(Object.values(forests)).size, 3);
    const year = new Date().getFullYear();
    same([...photos], [`jetbrains 1970`, `home ${year}`, `cloud9 ${year}`]);
    same(parts.slice(0, 7).map(({ part }) => part), ['title', 'piece', 'joke', 'title', 'piece', 'joke', 'title']);
    const lengths = parts.slice(1, 6).map(({ pictures }) => pictures / 20);
    const wanted = [5.9, 3.9, 6, 5.9, 3.9];
    if (lengths.some((length, i) => Math.abs(length - wanted[i]) > 0.16)) throw new Error(`They take ${lengths} s`);

    // A message takes a moment, so one picture at each change may be another one.
    if (apart > 2 * parts.length) throw new Error(`${apart} pictures of the two windows are different`);

    // He is right, then wrong, then right again.
    const pieces = player.runs.filter(({ time, shots }) => shots.length && time < 40);
    const ends = pieces.slice(0, 3).map(({ shots }) => shots.slice(-3).map(kindOf).join());
    same(ends, Array(3).fill('read,unread,read'));
    same(new Set(pieces.slice(0, 3).map(({ points }) => points)).size, 3);
    for (const page of [player, line]) {
      const kept = await runsKept(page);
      if (kept > 1) throw new Error(`C# still has ${kept} runs`);
      same(page.game.errors, 0);
    }

    // Without the player's window the line's goes on by itself.
    player.frameElement.remove();
    const alone = new Set();
    for (let pictures = 0; pictures < 1000; pictures++) {
      const { words } = passTime(line, 0.05);
      same(words.includes("Who's next?"), true);
      alone.add(line.game.night);
    }
    same([alone.size, line.game.errors], [3, 0]);
    line.frameElement.remove();
  },

  async 'A key starts a run in every part of the show'() {
    const page = await openPage();
    for (const wanted of ['piece', 'joke', 'title', 'piece']) {
      let part;
      while (part !== wanted) part = await partOfTheShow(passTime(page, 0.05));
      passTime(page, 1);
      const { night } = page.game;
      startRun(page);
      passTime(page, 0.05);
      same([wanted, page.game.screen, page.game.night], [wanted, 'count', night]);
      release(page);
      passTime(page, 15.2);
      same([wanted, page.game.screen], [wanted, 'show']);

      // The piece that was broken off is gone, and the next one is played from its beginning.
      part = null;
      while (part !== 'piece') part = await partOfTheShow(passTime(page, 0.05));
      const { runs } = page;
      while (part === 'piece') part = await partOfTheShow(passTime(page, 0.05)) ?? 'joke';
      const last = runs.findLast(({ time, shots }) => time > 20 && shots.length);
      same([wanted, last.shots.slice(-3).map(kindOf).join()], [wanted, 'read,unread,read']);
    }
    const kept = await runsKept(page);
    same([kept < 2, page.game.errors], [true, 0]);
    page.frameElement.remove();
  },

  async "The line's show follows the player's"() {
    const player = await openPage();
    const line = await openPage('index.html?line');

    // The line goes first here, and a little faster. It must not begin a part or a night before it is told.
    const standsIn = ({ document, game }) => [document.body.dataset.part, game.night];
    passTogether([player, line], 1.1);
    for (let pictures = 0; pictures < 640; pictures++) {
      passTime(line, pictures % 4 ? 0.05 : 0.1);
      same([pictures, ...standsIn(line)], [pictures, ...standsIn(player)]);
      passTime(player, 0.05);
    }

    // The player's window loses a moment in the middle of a piece. The line waits and doesn't go back to the title.
    const both = () => passTogether([player, line], 0.05);
    while (await partOfTheShow(both()[0]) !== 'piece');
    for (let pictures = 0; pictures < 20; pictures++) both();
    for (let times = 0; times < 6; times++) passTime(line, 0.05);
    for (let pictures = 0; pictures < 40; pictures++) {
      same([pictures, await partOfTheShow(both()[1])], [pictures, 'piece']);
    }

    // Another window joins in the middle of one. It sees the title until it has caught up, and then the same piece.
    while (await partOfTheShow(both()[0]) !== 'title');
    while (await partOfTheShow(both()[0]) !== 'piece');
    line.frameElement.remove();
    const later = await openPage('index.html?line');
    const parts = [];
    for (let pictures = 0; pictures < 80; pictures++) {
      const [picture, lines] = passTogether([player, later], 0.05);
      parts.push(await partOfTheShow(lines));
      if (pictures < 60) continue;
      same([pictures, copiesIn(lines) === copiesIn(picture)], [pictures, true]);
    }
    same([parts[0], parts.at(-1)], ['title', 'piece']);
    for (const page of [player, later]) {
      same(page.game.errors, 0);
      page.frameElement.remove();
    }
  },

  async 'After a touch it says how to play with a finger'() {
    const page = await openPage();
    const howToPlay = { piece: 'Hold left or right', title: 'Hold left or right to run. Let go to stop.' };
    const pointsWith = pointerType => page.document.body.dispatchEvent(
      new page.PointerEvent('pointerdown', { pointerType, bubbles: true }));
    for (const part of ['title', 'piece']) {
      while (await partOfTheShow(passTime(page, 0.05)) !== part);
      pointsWith('touch');
      const { words } = passTime(page, 0.05);
      same([part, words.includes(howToPlay[part]), page.look.drawnKeys().length], [part, true, 0]);
      pointsWith('mouse');
      same([part, passTime(page, 0.05).words.includes('Press'), page.look.drawnKeys().length], [part, true, 2]);
    }
    page.frameElement.remove();
  },

  async 'No screen names a company'() {
    for (const night of ['home', 'cloud9', 'jetbrains']) {
      const player = await openPage(`index.html?night=${night}`);
      const line = await openPage(`index.html?line&night=${night}`);
      for (let pictures = 0; pictures < 330; pictures++) {
        const seen = passTogether([player, line], 0.05);
        namesNobody(`show, ${night}`, seen.flatMap(({ orders }) => allWords(orders)));
        same([player.game.night, line.game.night], [night, night]);
      }
      for (const page of [player, line]) namesNobody(`page, ${night}`, wordsOfThePage(page));
      player.frameElement.remove();
      line.frameElement.remove();
    }
  },

  async 'A night changes nothing that has to be read'() {
    const { recorded } = await rulesAndRuns();
    const nights = [];
    for (const night of ['home', 'cloud9', 'jetbrains']) {
      const player = await openPage(`index.html?night=${night}`);
      nights.push({ night, player });
      startRun(player);
    }
    while (nights[0].player.game.screen !== 'card') {
      const seen = nights.map(({ night, player }) => {
        holdAsRecorded(player, recorded[37]);
        const { orders, notes, words } = passTime(player, 0.05);
        const forTheLine = player.game.screen === 'card' ? [] : pictureOfTheLine(player);
        namesNobody(`run, ${night}`, [...allWords(orders), ...allWords(forTheLine)]);
        return { night, player: [...toRead(orders), ...notes, ...words], line: toRead(forTheLine) };
      });
      for (const side of ['player', 'line']) {
        const [home, ...others] = seen.map(picture => JSON.stringify(picture[side]));
        others.forEach((other, i) => {
          if (other === home) return;
          const place = `${seen[i + 1].night}, ${side}, ${nights[0].player.game.run.time.toFixed(2)} s`;
          throw new Error(`${place}: something else than in the woods. ${firstDifference(other, home)}`);
        });
      }
    }

    // The card too. Only its button says where it goes on.
    const cards = nights.map(({ night, player }) => {
      const { orders, notes } = passTime(player, 2);
      namesNobody(`card, ${night}`, [...allWords(orders), ...wordsOfThePage(player)]);
      return JSON.stringify([...toRead(orders), ...notes]);
    });
    same(new Set(cards).size, 1);

    // But the forest is another one on each of them.
    const forests = nights.map(({ player }) => {
      const { orders } = passTime(player, 0.05);
      return orders.filter(({ name }) => name === 'drawImage').map(({ values: [image] }) => image).join();
    });
    same(new Set(forests).size, 3);

    // And when you stop on the title, you hold up what belongs to it: twigs, foam hands or braces.
    const { canvas, setNight, drawTitle } = await drawing();
    const held = nights.map(({ night }) => {
      setNight(night);
      const orders = ordersFor(canvas, () => drawTitle(3, 'player'));
      const has = (wanted, ...first) => orders.some(({ name, values }) => {
        return name === wanted && first.every((value, i) => values[i] === value);
      });
      const shows = [has('ellipse', 0, 0, 4.4, 8), has('roundRect', -12, -21), has('bezierCurveTo')];
      return [night, ...shows, has('fillStyle', '#19C79C'), has('fillStyle', '#00AEEF'), has('strokeStyle', '#FCF84A')];
    });
    same(held, [
      ['home', true, false, false, true, false, false],
      ['cloud9', false, true, false, false, true, false],
      ['jetbrains', false, false, true, false, false, true],
    ]);
    for (const { player } of nights) {
      same([player.game.screen, player.game.errors], ['card', 0]);
      player.frameElement.remove();
    }
  },

  async 'Every run is on the next night, or always on the one that is on'() {
    const nightsOf = async (address, stored) => {
      const page = await openPage(address, { stored });
      const nights = [page.game.night];
      for (let runs = 0; runs < 4; runs++) {
        startRun(page);

        // The old photos on his string are of the same night, also if the run before was on another one.
        passTime(page, 0.05);
        const years = allWords(page.drawn).filter(word => /^\d{4}$/.test(word)).slice(0, 1).join();
        nights.push(`${page.game.night} ${years}`);
        release(page);
        passTime(page, 15.2);
        same(page.game.screen, 'show');
      }
      same(page.game.errors, 0);
      page.frameElement.remove();
      return nights;
    };
    const [stands, code, woods] = ['cloud9 2013', 'jetbrains 1970', 'home 1958'];
    same(await nightsOf('index.html'), ['cloud9', stands, code, woods, stands]);
    same(await nightsOf('index.html?night=jetbrains'), ['jetbrains', code, code, code, code]);
    const key = 'unreadable nights';
    same(await nightsOf('index.html', { [key]: '["home","cloud9"]' }), ['cloud9', stands, woods, stands, woods]);
    same(await nightsOf('index.html', { [key]: '["home"]' }), ['home', woods, woods, woods, woods]);
    for (const nothing of ['[]', '{', '["moon"]', 'null', '7']) {
      const page = await openPage('index.html', { stored: { [key]: nothing } });
      same([nothing, page.game.night, page.game.errors], [nothing, 'cloud9', 0]);
      page.frameElement.remove();
    }
    same(await nightsOf('index.html', null), ['cloud9', stands, code, woods, stands]);

    // From the card too, and the line goes along.
    const player = await openPage();
    const line = await openPage('index.html?line');
    startRun(player);
    while (player.game.screen !== 'card') passTogether([player, line], 0.05);
    passTogether([player, line], 1.5);
    same([player.game.night, line.game.night], ['cloud9', 'cloud9']);
    startRun(player);
    passTogether([player, line], 0.05);
    same([player.game.night, line.game.night], ['jetbrains', 'jetbrains']);
    player.frameElement.remove();
    line.frameElement.remove();
  },

  async '"Slower" and "Less motion" can be reached on the title and in the piece'() {
    const page = await openPage();
    const { document: { body }, game } = page;
    const [slow, calm] = ['#slow', '#calm'].map(name => page.document.querySelector(name));
    const pressed = () => [slow, calm].map(button => button.getAttribute('aria-pressed'));
    const until = async part => {
      for (let pictures = 0; pictures < 400; pictures++) {
        const picture = passTime(page, 0.05);
        if (await partOfTheShow(picture) === part) return picture;
      }
      throw new Error(`There is no ${part}`);
    };
    for (const part of ['title', 'joke', 'piece']) {
      await until(part);

      // Not every computer has the font that the page asks for first, and the others are wider.
      for (const font of ['', widerFont]) {
        const places = [slow, calm].map(button => {
          button.style.fontFamily = font;
          const { left, top, right, bottom, height } = button.getBoundingClientRect();
          const place = `${part}, ${button.textContent} ${font}`;
          const inside = left >= 0 && top >= 0 && right <= page.innerWidth && bottom <= page.innerHeight;
          same([place, button.checkVisibility(), inside, height >= 24], [place, true, true, true]);

          // Nothing else lies over it.
          const middle = page.document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
          same([place, middle === button], [place, true]);
          return () => button.getBoundingClientRect();
        });

        // Less than a pixel of empty edge doesn't matter.
        const [one, other] = places.map(place => place());
        if (one.right > other.left && one.bottom > other.top + 1) throw new Error(`${part}: they overlap ${font}`);
      }
      const footer = page.document.querySelector('footer');
      same([part, footer.checkVisibility()], [part, part !== 'piece']);

      // With the keyboard: Tab goes to everything that has a place in its order, and the browser presses the button.
      for (const button of [slow, calm]) {
        button.focus();
        same([part, button.tabIndex, page.document.activeElement === button], [part, 0, true]);
        for (const code of ['Space', 'Enter']) {
          same([part, code, press(page, code).defaultPrevented], [part, code, false]);
          press(page, code, false);
          passTime(page, 0.05);
          same([part, code, game.screen, game.run], [part, code, 'show', null]);
        }
      }
    }

    // "Slower" changes the speed of the piece and nothing about where it is. His photo says so too.
    slow.click();
    same([game.slow, game.calm, ...pressed()], [true, false, 'true', 'false']);
    let pieces = 0;
    let strokes = 0;
    await until('joke');
    for (let picture = await until('piece'); await partOfTheShow(picture) === 'piece'; pieces++) {
      const digits = picture.orders.filter(({ name, values: [value] }) => name === 'strokeStyle' && value === orange);
      strokes = Math.max(strokes, digits.length);
      picture = passTime(page, 0.05);
    }
    same(strokes, 42);
    if (Math.abs(pieces / 20 - 5.86 / 0.7) > 0.2) throw new Error(`A slow piece takes ${pieces / 20} s`);

    // "Less motion" shows the title and nothing else.
    await until('piece');
    calm.click();
    same([game.slow, game.calm, ...pressed()], [true, true, 'true', 'true']);
    const still = passTime(page, 0.05);
    same([await partOfTheShow(still), inWords(passTime(page, 1).orders) === inWords(still.orders)], ['title', true]);
    calm.click();
    same([game.calm, ...pressed()], [false, 'true', 'false']);
    await until('piece');
    await until('joke');
    calm.click();
    calm.focus();

    // Both hold for the whole run, and the next visitor finds them off.
    press(page, 'ArrowRight');
    passTime(page, 4);
    same([game.screen, game.slow, game.calm, page.document.activeElement === body], ['run', true, true, true]);
    same([slow, calm].map(button => button.checkVisibility()), [false, false]);
    press(page, 'ArrowRight', false);
    passTime(page, 15.2);
    same([game.screen, game.slow, game.calm, ...pressed(), game.errors], ['show', false, false, 'false', 'false', 0]);
    page.frameElement.remove();

    const line = await openPage('index.html?line');
    const there = [...line.document.querySelectorAll('button')].filter(button => button.checkVisibility());
    same(there.length, 0);
    line.frameElement.remove();
  },

  async "The system's setting for less motion counts from the first picture"() {
    let letRulesCome;
    const rulesCome = new Promise(done => { letRulesCome = done; });
    const page = await openFrame('index.html', { rulesCome, lessMotion: true });
    const first = inWords(passTime(page, 0.02).orders);
    const button = page.document.querySelector('#calm');
    same([page.game.calm, button.getAttribute('aria-pressed')], [true, 'true']);
    letRulesCome();
    await (await page.use('rules.js')).ready();
    for (const seconds of [1, 30]) {
      const later = inWords(passTime(page, seconds).orders);
      if (later !== first) throw new Error(`After ${seconds} s something has moved. ${firstDifference(later, first)}`);
    }
    same(page.game.night, 'cloud9');

    // The next visitor gets what the system says again, and not what the last one has chosen.
    button.click();
    same(page.game.calm, false);
    startRun(page);

    // In the middle of a run nothing changes, or the line would see another one.
    page.setLessMotion(false);
    page.setLessMotion(true);
    same(page.game.calm, false);
    release(page);
    passTime(page, 15.2);
    same([page.game.screen, page.game.calm], ['show', true]);
    page.setLessMotion(false);
    same([page.game.calm, button.getAttribute('aria-pressed')], [false, 'false']);
    const [one, other] = [0.5, 1].map(seconds => inWords(passTime(page, seconds).orders));
    same([one === other, page.game.errors], [false, 0]);
    page.frameElement.remove();
  },

  async 'With less motion nothing jumps, grows or turns'() {
    const { recorded, numbers: { half } } = await rulesAndRuns();
    const life = 2 * half * 0.92;
    const player = await openPage();
    const line = await openPage('index.html?line');
    const kinds = new Set();
    for (const file of [recorded[12], recorded[37]]) {
      player.document.querySelector('#calm').click();
      startRun(player);
      while (player.game.screen !== 'card') {
        holdAsRecorded(player, file);
        const pictures = passTogether([player, line], 0.05);
        const { run, scene, screen } = player.game;
        const place = `${file.name}, ${screen}, ${run.time.toFixed(2)} s`;
        sameRun(place, player, line, pictures[1]);
        if (screen === 'card') break;
        kinds.add(scene.landed?.kind);
        for (const { orders } of pictures) standsStill(place, orders, life);
      }

      // On the card everything is there at once, and nothing of it moves again.
      const first = passTogether([player, line], 0.05);
      passTogether([player, line], 1.27);
      const button = player.document.querySelector('#crowd');
      same([file.name, button.checkVisibility(), button.style.opacity], [file.name, true, '1']);
      const later = passTogether([player, line], 3);
      first.forEach(({ orders }, i) => {
        if (inWords(orders) !== inWords(later[i].orders)) throw new Error(`${file.name}: the card moves`);
      });

      // The switch is only on the show.
      release(player);
      passTogether([player, line], 25.1);
    }
    for (const kind of ['test', 'read', 'unread', 'none']) same([kind, kinds.has(kind)], [kind, true]);
    same([player.game.errors, line.game.errors], [0, 0]);
    player.frameElement.remove();
    line.frameElement.remove();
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
    passTime(page, 0.5);
    startRun(page);
    const { time, points, shots } = page.game.run;
    same([time, points, shots.length, page.game.errors], [-2.4, 0, 0, 0]);
    page.frameElement.remove();
  },

  async 'The card says what the rules say, and shows every picture he took'() {
    const { rules, numbers: { unread, unreadable }, recorded } = await rulesAndRuns();
    const page = await openPage();
    const told = page.document.querySelector('#told');
    const faces = new Map();
    for (const number of [0, 12, 23, 26, 27, 34, 36, 37, 39]) {
      const file = recorded[number];
      startAsRecorded(page);
      same([file.name, page.game.card, told.textContent], [file.name, null, '']);
      playToTheCard(page, file);
      const { run, card, night } = page.game;
      const wanted = cardOf(rules, file);
      same([file.name, card], [file.name, wanted]);
      const { word, points, sharp, taken, lines } = wanted;
      const inTotal = points.toLocaleString('en-US');

      // All photos on his string fall down, and the forest stays where it was.
      const early = passTime(page, 0.25);
      const hung = page.game.scene.pegs.filter(({ picture }) => picture).length;
      same([file.name, photosIn(early.orders, 44).length], [file.name, hung]);
      same([file.name, treesIn(early.orders)], [file.name, treesIn(pictureOfTheLine(page))]);
      const { orders, words } = passTime(page, 2.75);
      const short = { READ: unread - points, UNREAD: unreadable - points }[word];
      const tag = short ? [`${short.toLocaleString('en-US')} pts short`] : [];
      same([file.name, ...words], [file.name, ...tag, inTotal, ...lines]);
      checkName(file.name, orders, word);
      same([file.name, told.textContent, told.ariaLive, told.checkVisibility()], [
        file.name, `${word}. ${inTotal} points. ${lines.join(' ')}`, 'polite', true,
      ]);
      same([file.name, told.offsetWidth, page.getComputedStyle(told).clipPath], [file.name, 1, 'inset(50%)']);

      // The tag lies on letters that you haven't earned, and on the card. In a wide font it goes further to the left.
      const onTheTag = placesOfWords(page, orders).find(({ text }) => text === tag[0]);
      const [from, to] = word === 'READ' ? [228, 517] : [885, 1290];
      if (onTheTag && (onTheTag.left - 20 < from - 1 || onTheTag.right + 20 > to)) {
        throw new Error(`${file.name}: the tag goes from ${onTheTag.left} to ${onTheTag.right}`);
      }
      const strange = [...words, ...wordsOfThePage(page)].find(text => /undefined|NaN|null|\bof 0\b/.test(text));
      if (strange) throw new Error(`${file.name}: ${strange}`);

      // Each picture is what he has got, in the order in which he took them.
      const photos = photosIn(orders, 10);
      const shots = run.shots.filter(shot => !shot.test && shot.fired);
      same([file.name, photos.length, shots.length], [file.name, taken, taken]);
      const isSharp = ({ copied }) => JSON.stringify(allIn(copied).map(({ values }) => values)).includes(lightFace);
      same([file.name, ...photos.map(isSharp)], [file.name, ...shots.map(({ hit }) => hit)]);
      same([file.name, photos.filter(isSharp).length], [file.name, sharp]);
      let reads = 0;
      photos.forEach(({ width, middle, height, copied, name }, i) => {
        const place = [file.name, 'picture', i, ...[width, middle, height].map(unit => unit.toFixed(1))].join(' ');
        const [halfWidth, halfHeight] = [width / 2, width * 0.67];
        const inside = middle - halfWidth >= 220 && middle + halfWidth <= 1380;
        const between = height - halfHeight >= 466 && height + halfHeight <= 648 - 0.72 * 42;
        same([place, width >= 44, inside, between], [place, true, true, true]);

        // His faces take turns, and a blurry one is smeared the more, the more it paid.
        const { hit, points: paid, guess, dir, end, aim } = shots[i];
        const copies = copied.filter(order => order.name === 'drawImage').length;
        const smear = Math.min(1 + Math.max(Math.floor((paid - 100) / 45), 0), 4);
        same([place, copies], [place, hit ? 0 : 9 + 2 * smear]);
        const face = ['caught', 'shut', 'caught', 'blinks', 'caught', 'grins'][hit ? reads++ % 6 : 0];
        const pose = `${guess === 'stop' ? 'stands' : 'runs'} ${guess === 'back' ? -dir : dir} ${face}`;
        const shows = `${night} ${hit ? pose : `blur ${smear} ${end < aim ? -1 : 1}`}`;
        if (!faces.has(shows)) faces.set(shows, name);
        same([place, shows, faces.get(shows)], [place, shows, name]);
      });

      // All of it lies on the card, and nothing over something else.
      checkPlacesOnTheCard(file.name, orders, photos, page);
    }
    same(new Set(faces.values()).size, faces.size);
    same(page.game.errors, 0);
    page.frameElement.remove();
  },

  async 'The points run up, and each part of the name is taped on with a sound'() {
    const { numbers: { unread, unreadable }, recorded } = await rulesAndRuns();
    const { play } = await sounds();
    const page = await openPage();
    for (const number of [26, 37, 39, 23]) {
      const file = recorded[number];
      startAsRecorded(page);
      playToTheCard(page, file);
      const { card: { word, points } } = page.game;

      // When the points that run up are at so many.
      const at = reached => 0.5 + 0.8 * (1 - Math.cbrt(1 - reached / points));
      const times = {
        ...Object.fromEntries([...'READ'].map((_, i) => [i + 2, 0.28 + 0.05 * i])),
        ...word !== 'READ' && Object.fromEntries([...'UN'].map((_, i) => [i, at(unread) + 0.05 * i])),
        ...word === 'UNREADABLE' && Object.fromEntries([...'ABLE'].map((_, i) => [i + 6, at(unreadable) + 0.05 * i])),
      };
      const heard = [
        ...Object.values(times).map(time => [time, 'strip']),
        ...Array.from({ length: 14 }, (_, k) => [at(points * k / 14), 'tick', k / 14]),
        [times[2], 'rung', 0],
        ...word === 'READ' ? [] : [[times[0], 'rung', 1]],
        ...word === 'UNREADABLE' ? [[times[9] + 0.1, 'win']] : [],
      ];

      // A little off the round times, or the last digit would decide on which picture something comes.
      passTime(page, 0.003);
      for (let picture = 1; picture < 150; picture++) {
        const seconds = 0.003 + picture / 60;
        const place = `${file.name}, ${seconds.toFixed(3)} s`;
        const { orders, words, notes } = passTime(page, 1 / 60);
        const due = heard.filter(([time]) => time > seconds - 1 / 60 && time <= seconds);
        sameSounds(place, notes, due.flatMap(([, ...sound]) => play(...sound)));
        const on = Object.keys(times).filter(i => times[i] < seconds);

        // While a letter is slapped on it is larger, and reaches over to the ones beside it.
        if (on.every(i => seconds - times[i] > 0.08)) checkName(place, orders, word, on);
        const part = Math.min(Math.max((seconds - 0.5) / 0.8, 0), 1);
        const counted = Math.round(points * (1 - (1 - part) ** 3)).toLocaleString('en-US');
        same([place, words.find(text => /^[\d,]+$/.test(text))], [place, counted]);

        // Leaves, paper or lines of code, as when you get away in a run.
        const sizes = ['-15,-15,30,30', '-11,-15,22,30', '-22,-6.5,44,13'];
        const fly = orders.filter(({ values }) => sizes.includes(`${values.slice(0, 4)}`));
        const since = word === 'UNREADABLE' ? seconds - times[9] - 0.12 : -1;
        if (Math.abs(since) > 0.02) same([place, fly.length], [place, since > 0 && since < 1.3 ? 34 : 0]);
        const short = words.some(text => text.endsWith('pts short'));
        if (word !== 'UNREADABLE' && Math.abs(seconds - 1.4) > 0.05) same([place, short], [place, seconds > 1.4]);
      }
    }
    page.frameElement.remove();
  },

  async 'On the card left goes on, right shows the replay, and not before 1.4 seconds'() {
    const { recorded } = await rulesAndRuns();
    const page = await openPage();
    const { document: { body }, game } = page;
    const [again, crowd, told] = ['#again', '#crowd', '#told'].map(name => page.document.querySelector(name));
    const buttons = [again, crowd];
    const shown = () => buttons.map(button => button.checkVisibility({ opacityProperty: true }));
    same(shown(), [false, false]);
    const nights = ['cloud9', 'jetbrains', 'home'];
    const places = ['the stands', 'the code', 'the woods'];
    const goOn = [
      () => press(page, 'ArrowLeft'), () => press(page, 'KeyA'), () => press(page, 'Space'),
      () => press(page, 'Enter'), () => again.click(),
    ];
    const toTheReplay = [() => press(page, 'ArrowRight'), () => press(page, 'KeyD'), () => crowd.click()];
    const letGo = () => ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].forEach(code => press(page, code, false));
    for (const [i, answer] of goOn.entries()) {
      if (game.screen === 'show') startRun(page);
      same([i, game.screen, game.card, shown(), told.textContent], [i, 'count', null, [false, false], '']);
      playToTheCard(page, recorded[12]);

      // You may still be running.
      for (const seconds of [0.1, 1, 0.19, 0.1]) {
        // He is still pulling the card open.
        same([i, shown()], [i, [false, false]]);
        passTime(page, seconds);
        for (const tries of [...goOn, ...toTheReplay]) tries();
        letGo();
        same([i, game.screen], [i, 'card']);
      }

      // 1.39 s are over.
      passTime(page, 0.03);
      if (i === 4) {
        answer();
        same([i, game.screen], [i, 'count']);
        break;
      }
      passTime(page, 0.22);
      same([i, shown(), game.night], [i, [true, true], nights[i % 3]]);
      same([again.textContent.trim(), crowd.textContent.trim()], [
        `On to ${places[(i + 1) % 3]}`, 'See what the crowd saw',
      ]);

      // A key that is still down doesn't count, and with the focus on a button the browser presses that one.
      press(page, 'ArrowLeft', true, { repeat: true });
      press(page, 'ArrowRight', true, { repeat: true });
      for (const button of buttons) {
        button.focus();
        for (const code of ['Space', 'Enter']) same([code, press(page, code).defaultPrevented], [code, false]);
      }
      same([i, game.screen], [i, 'card']);
      page.document.activeElement.blur();
      const { run } = game;
      if (i < 3) {
        checkWayBack(page, toTheReplay[i], buttons);
        same([i, game.run === run], [i, true]);
      }
      answer();
      letGo();
      const { time, points, shots } = game.run;
      same([i, game.screen, time, points, shots.length], [i, 'count', -2.4, 0, 0]);
      same([i, page.document.activeElement === body, game.slow, game.calm], [i, true, false, false]);
    }
    same([game.errors, await runsKept(page) <= 3], [0, true]);
    page.frameElement.remove();

    // With one night there is no other one to go to.
    const stays = await openPage('index.html?night=home');
    startRun(stays);
    playToTheCard(stays, recorded[39]);
    passTime(stays, 1.42);

    // The last note of the card is due at 1.55 s. Whoever looks at the replay before doesn't hear it afterwards.
    press(stays, 'ArrowRight');
    passTime(stays, 0.4);
    press(stays, 'KeyQ');
    const { notes } = passTime(stays, 0.05);
    same([stays.game.screen, notes], ['card', []]);
    same(stays.document.querySelector('#again').textContent.trim(), 'Back to the woods');
    stays.frameElement.remove();
  },

  async 'The replay shows the run once more from the side of the line'() {
    const { rules, numbers: { wait, length, tests, pause }, recorded } = await rulesAndRuns();
    const { play } = await sounds();
    const player = await openPage();
    const line = await openPage('index.html?line');
    const cases = [
      { file: recorded[37], back: 'Any key: back' },
      { file: recorded[12], back: 'Tap: back', slower: 1 / 0.7 },
      { file: recorded[34], back: 'Any key: back', calm: true },
    ];
    for (const { file, back, slower = 1, calm = false } of cases) {
      if (slower > 1) player.document.querySelector('#slow').click();
      if (calm) player.document.querySelector('#calm').click();
      startAsRecorded(player);
      playToTheCard(player, file);
      passTogether([player, line], 2);
      const { run } = player.game;
      const wanted = run.shots.filter(shot => shot.sure).map(shot => shot.time);
      const kept = await runsKept(player);
      const pointerType = back.startsWith('Tap') ? 'touch' : 'mouse';
      player.document.body.dispatchEvent(new player.PointerEvent('pointerdown', { pointerType, bubbles: true }));
      press(player, 'ArrowRight');
      press(player, 'ArrowRight', false);
      same([file.name, player.game.screen, player.game.run === run], [file.name, 'replay', true]);
      const { scene } = player.game;
      const again = scene.run;
      if (Math.abs(again.time - wanted[0] + 0.4) > 0.02) throw new Error(`${file.name}: it begins at ${again.time}`);
      const normal = time => wanted.some(warned => time > warned - 0.3 && time < warned + wait + 0.4);

      const guessed = new Set();
      const warned = new Set();
      let seconds = 0;
      let last;
      for (let pictures = 0; player.game.screen === 'replay' && seconds < 120; seconds += 1 / 30) {
        const before = { clock: scene.clock, time: again.time, pause: again.pause, open: again.shot };
        const landed = again.shots.length;
        const turn = scene.turns.at(-1);
        const picture = passTime(player, 1 / 30);
        const place = `${file.name}, replay, ${again.time.toFixed(2)} s`;

        // For the line the same time passes, in larger steps.
        if (++pictures % 15 === 0) {
          const { words } = passTime(line, 0.5);
          same([place, line.game.screen, words.includes("Who's next?")], [place, 'card', true]);
        }
        if (player.game.screen !== 'replay') break;
        last = picture;
        const { orders, words, notes } = picture;
        const missing = [back, 'What the', 'crowd saw'].filter(text => !words.includes(text));
        same([place, ...missing], [place]);
        const isNormal = normal(before.time) || before.pause > 0;
        const staysNormal = isNormal && (normal(again.time) || again.pause > 0);
        const steps = Math.round((scene.clock - before.clock) * 120);
        const skips = calm && steps > 5;
        if (staysNormal && !skips && Math.abs(steps - 4 / slower) > 1) {
          throw new Error(`${place}: ${steps} steps in a picture`);
        }
        const staysFast = !isNormal && !normal(again.time) && !(again.pause > 0);

        // What lies between is fast, and nothing of it is heard.
        if (staysFast && !calm && !again.over && Math.abs(steps - 32 / slower) > 2) {
          throw new Error(`${place}: ${steps} steps in a fast picture`);
        }
        if (staysFast && calm) throw new Error(`${place}: this part has to be skipped`);

        // That happens in one picture, and it can begin and end in the middle of it.
        if (skips) continue;
        const ring = orders.some(({ name, values: [, y] }) => name === 'ellipse' && y === 746);
        // No ring and no windows with their wide white frames either, and no words about a shot.
        if (staysFast) same([place, notes.length], [place, 0]);
        if (!normal(again.time) && !(again.pause > 0)) {
          const frames = orders.some(({ name, values: [value] }) => name === 'lineWidth' && value === 34);
          const about = words.filter(word => /^(\+|He (bet|almost|wasn't))/.test(word));
          same([place, ring, frames, ...about], [place, false, false]);
        }
        if (!staysNormal) continue;

        // A shot without a picture belongs to the fast part, and nothing of it is left over.
        if (words.some(word => /^He (almost|wasn't)/.test(word))) throw new Error(`${place}: words without a shot`);
        const { shot } = again;
        same([place, ring], [place, Boolean(shot)]);
        const heard = [];
        if (shot && !before.open) {
          warned.add(shot.time);
          heard.push(...warningSounds(again, { wait, length, tests }, slower));
        }
        if (again.shots.length > landed) {
          heard.push(...soundsOf(again.shots.at(-1), scene.landed.pause / pause * slower));
        }
        if (scene.turns.at(-1) !== turn) heard.push([scene.running ? 'scuff' : 'rustle']);
        sameSounds(place, notes, heard.flatMap(sound => play(...sound)));

        // The guess stands there before the shot, and the picture is what the line has seen.
        const calls = /^(RUNS|RUNS ON|STAYS|STOPS|TURNS BACK)$/;
        if (shot?.sure && again.time - shot.time > 0.3) {
          const onPhotos = orders.flatMap(({ copied }) => copied ? allWords(copied) : []);
          same([place, onPhotos.some(word => calls.test(word))], [place, true]);
          guessed.add(shot.time);
        }
      }
      const inTenths = times => [...times].map(time => time.toFixed(1)).sort();
      same([file.name, inTenths(guessed)], [file.name, inTenths(wanted)]);
      same([file.name, wanted.every(time => inTenths(warned).includes(time.toFixed(1)))], [file.name, true]);

      // It ends with the points of the run, and then the card is there as if nothing had been.
      same([file.name, again.over, again.points, again.shots.length], [
        file.name, true, run.points, run.shots.length,
      ]);
      same([file.name, last.words.includes(run.points.toLocaleString('en-US'))], [file.name, true]);
      same([file.name, player.game.screen, player.game.scene === scene], [file.name, 'card', false]);
      await isDropped(player, again);
      same(await runsKept(player), kept);
      const expected = lengthOfTheReplay(rules, file, wanted[0] - 0.4, normal, calm) * slower;
      if (Math.abs(seconds - expected) > 0.3) throw new Error(`${file.name}: ${seconds} s instead of ${expected} s`);
      const card = passTime(player, 0.05);
      const rest = passTime(player, 3);
      same([file.name, ...card.words], [file.name, ...rest.words]);

      // Whoever has only watched gets as long to read as anybody else.
      passTogether([player, line], 20);
      same([file.name, player.game.screen, line.game.screen], [file.name, 'card', 'card']);
      passTogether([player, line], 5.1);
      same([file.name, player.game.screen, line.game.screen], [file.name, 'show', 'show']);
    }
    same([player.game.errors, line.game.errors], [0, 0]);
    player.frameElement.remove();
    line.frameElement.remove();
  },

  async 'In a wider font no word leaves the card, its button or its place on a photo'() {
    const { recorded } = await rulesAndRuns();
    const page = await openPage();
    const [again, crowd] = ['#again', '#crowd'].map(name => page.document.querySelector(name));
    for (const font of ['', widerFont]) {
      const seen = new Set();
      page.widerFont = Boolean(font);
      for (const button of [again, crowd]) button.style.fontFamily = font;
      for (const file of [recorded[11], recorded[25], recorded[35], recorded[37]]) {
        startAsRecorded(page);
        const beside = new Set();
        const ofRead = /^(You (ran|stayed|stopped|turned)|There you are|Too late)/;
        playToTheCard(page, file, ({ orders, words }) => {
          const text = words.find(word => ofRead.test(word));
          if (!text || beside.has(text)) return;
          beside.add(text);

          // So much room is there beside the letters READ.
          const { width } = placesOfWords(page, orders).find(place => place.text === text);
          if (width > 227) throw new Error(`${text} is ${width} wide`);
        });
        beside.forEach(text => seen.add(text));
        const { orders } = passTime(page, 3);
        checkPlacesOnTheCard(`${file.name} ${font}`, orders, photosIn(orders, 10), page);
        for (const button of [again, crowd]) {
          const edge = button.getBoundingClientRect();

          // Below sentence 3 and on the card, in units of the stage.
          const place = [edge.left, edge.top, edge.right, edge.bottom].map(pixels => Math.round(pixels * 1.25));
          same([file.name, ...place], [file.name, ...button === again ? [264, 716, 731, 812] : [750, 716, 1336, 812]]);
          const { left, right, top, bottom } = button.firstElementChild.getBoundingClientRect();
          const fits = [left >= edge.left + 6, right <= edge.right - 6, top >= edge.top, bottom <= edge.bottom];
          same([file.name, font, button.textContent, ...fits].slice(3), Array(4).fill(true));

          // Smaller only where it has to be. The page's own font may be a wide one too.
          const sizeNow = () => parseFloat(page.getComputedStyle(button).fontSize) / 12.8;
          const size = sizeNow();
          const fit = button.style.getPropertyValue('--fit');
          button.style.removeProperty('--fit');
          const hasRoom = button.firstElementChild.offsetWidth + sizeNow() * 12.8 <= button.clientWidth;
          button.style.setProperty('--fit', fit);
          same([button.textContent, hasRoom, size.toFixed(2) === '2.50'], [button.textContent, hasRoom, hasRoom]);
        }
      }

      // The widest one.
      same([font, seen.has('There you are.')], [font, true]);
    }
    page.frameElement.remove();
  },

  async 'After each shot you see, read and hear what happened'() {
    const { numbers, recorded } = await rulesAndRuns();
    const { play } = await sounds();
    const page = await openPage();
    const seen = {};
    for (const file of [recorded[0], recorded[12], recorded[37]]) {
      startRun(page);

      // What you read and hear is the same with less motion.
      if (file === recorded[12]) page.document.querySelector('#calm').click();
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
    same([page.game.screen, page.game.card], ['show', null]);

    // Somebody is still there who moves the mouse, touches the picture, or presses a key that does nothing.
    startRun(page);
    while (page.game.screen !== 'card') passTime(page, 0.05);
    release(page);
    const signsOfLife = [
      () => page.document.body.dispatchEvent(new page.PointerEvent('pointermove', { bubbles: true })),
      () => page.document.body.dispatchEvent(new page.PointerEvent('pointerdown', { bubbles: true })),
      () => press(page, 'KeyQ'),
    ];
    for (const showsUp of signsOfLife) {
      passTime(page, 20);
      showsUp();
      same(page.game.screen, 'card');
    }
    passTime(page, 24.9);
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

    // The unseen one while loading, and two for each run: its own and that of the look back. The show has some too, and
    // the one it will show next is still there.
    if (page.runs.length < 5) throw new Error(`Only ${page.runs.length} runs`);
    const kept = await runsKept(page);
    if (kept > 1) throw new Error(`C# still has ${kept} runs`);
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

    // The same card, and a question where the player has the two buttons.
    const cards = passTogether([player, line], 1.3).map(picture => picture.words);
    same(cards[1], cards[0]);
    const [ofThePlayer, ofTheLine] = passTogether([player, line], 2);
    same(ofTheLine.words, [...ofThePlayer.words, "Who's next?"]);
    same(line.game.card, player.game.card);
    checkPlacesOnTheCard('the card of the line', ofTheLine.orders, photosIn(ofTheLine.orders, 10), line);
    const [inThePage] = ['#again', '#crowd'].filter(name => line.document.querySelector(name).checkVisibility());
    same([inThePage, photosIn(ofTheLine.orders, 10).length], [undefined, line.game.card.taken]);
    same([line.sound, line.game.errors, player.game.errors], [undefined, 0, 0]);
    await isDropped(line, line.game.run);

    // The keys of its window answer too, all of them.
    for (const [code, screen] of [['KeyD', 'replay'], ['KeyQ', 'card'], ['Space', 'count']]) {
      press(line, code);
      press(line, code, false);
      same([code, player.game.screen], [code, screen]);
      passTogether([player, line], 0.4);
    }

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
      // The second window and a night of its own are the same page: the service worker gives each of them index.html.
      if (/service-worker(-assets)?\.js$|\?(check|line|(line&)?night=\w+)$/.test(name)) continue;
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

/** Where a computer has neither of the two fonts that the page asks for, its words are about this wide. */
const widerFont = 'Verdana, "DejaVu Sans", sans-serif';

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

    // Nobody reads these pictures, so they needn't take their time. What is on a copy is asked for later.
    if (page.unread && canvas.isConnected) return;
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
          set.call(this, name === 'font' && page.widerFont ? given.replace(/"Avenir Next".*/, widerFont) : given);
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

/** What the system and the staff have set. Otherwise the checks would go by what this computer happens to have. */
function standInSettings(page, { lessMotion = false, stored = {} }) {
  const settings = new page.EventTarget();
  const reduces = query => lessMotion && /prefers-reduced-motion: *reduce/.test(query);
  page.matchMedia = media => ({
    media,
    get matches() { return reduces(media); },
    addEventListener: (...given) => settings.addEventListener(...given),
  });
  page.setLessMotion = on => {
    lessMotion = on;
    settings.dispatchEvent(new page.MediaQueryListEvent('change', { matches: on }));
  };
  Object.defineProperty(page, 'localStorage', {
    get() {
      if (!stored) throw new Error('This browser keeps nothing');
      return { getItem: name => stored[name] ?? null };
    },
  });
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
 * what it is made of can be held back until `rulesCome`. `settings` are those of standInSettings().
 */
async function openFrame(address, { rulesCome, ...settings } = {}) {
  const frame = document.createElement('iframe');
  Object.assign(frame, { src: address, width: 1280, height: 720 });
  let page;

  // The first script of index.html calls this, before anything else of the page runs.
  window.standIns = opened => {
    page = opened;
    standIns(page);
    standInClock(page);
    standInChannel(page);
    standInSettings(page, settings);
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
async function openPage(address = 'index.html', settings) {
  const page = await openFrame(address, settings);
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
  page.look.drawRun(page.game.scene, 'line', { pace: page.game.slow ? 0.7 : 1, calm: page.game.calm });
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

/** Starts a run with an arrow key, and keeps it down. On the card the right one shows the replay. */
function startRun(page) {
  release(page);
  press(page, codes[page.game.screen === 'card' ? -1 : 1]);
  if (!page.game.run) throw new Error(`No run after a key on ${page.game.screen}`);
  page.startsAt = page.game.run.x;
}

/** The line stands where the player stands. Only during the look back it doesn't know yet that the shot has landed. */
function sameRun(place, player, line, picture) {
  const { screen, run, slow, calm, night } = player.game;
  if (screen === 'look back') {
    const { shots, shot } = line.game.run;
    const sameButForTheShot = ['run', run.shots.length - 1, run.shots.at(-1).time];
    same([place, line.game.screen, shots.length, shot?.time], [place, ...sameButForTheShot]);
    return;
  }
  const inNumbers = ({ time, x, key, points, shots }) => [place, time, x, key, points, shots.length];
  const settings = [line.game.slow, line.game.calm, line.game.night];
  same([...inNumbers(line.game.run), ...settings], [...inNumbers(run), slow, calm, night]);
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

/** Which part of the show this is, by what stands on it. Null for the moment in which his board is closed. */
async function partOfTheShow({ orders }) {
  if (await hasTape(orders, 'UNREADABLE', 104)) return 'title';
  if (await hasTape(orders, 'UNREADABLE', 42)) return 'piece';
  return await hasTape(orders, 'HOLD STILL', 96) || photosIn(orders).length ? 'joke' : null;
}

/** Where the trees and all photos are, and what is on them. */
function copiesIn({ orders }) {
  return inWords(orders.filter(({ name }) => name === 'drawImage'));
}

/** How far the trees have moved. */
function treesIn(orders) {
  const wide = orders.filter(({ name, values: [, , , w] }) => name === 'drawImage' && w === 1600);
  return wide.map(({ values: [, x] }) => x);
}

/** You on the title: where you are, which way you look, and where your two feet are on the stage. */
function yourFeet(orders) {
  const isFoot = ({ name, values: [, , w, h] }) => name === 'ellipse' && w === 20 && h === 7.4;
  const feet = orders.flatMap((order, i) => {
    if (!isFoot(order)) return [];
    const { at } = orders.slice(i).find(({ name }) => name === 'fill');
    const [x, y] = order.values;
    return { x: (at.a * x + at.c * y + at.e) * 1.25, y: at.b * x + at.d * y + at.f, dir: Math.sign(at.a) };
  });
  const [x] = orders.find(({ name, values: [, y] }) => name === 'translate' && y === 872).values;
  return { x, dir: feet[0].dir, feet };
}

/** Every word of a picture, also those on copies that were copied onto it. */
function allWords(orders) {
  return allIn(orders).filter(({ name }) => name === 'fillText').map(({ values: [word] }) => word);
}

function wordsOn(copied) {
  return allWords(copied).join(' ');
}

/** What HTML shows, and what a screen reader reads out. */
function wordsOfThePage({ document: { title, body } }) {
  const named = [...body.querySelectorAll('*')].flatMap(({ title: tip, ariaLabel, alt }) => [tip, ariaLabel, alt]);
  return [title, body.innerText, ...named].filter(Boolean);
}

function namesNobody(place, words) {
  const names = /cloud ?9|jet ?brains|riot|valorant|league of|ghost|scout report/i;
  const strange = words.filter(word => names.test(word));
  if (strange.length) throw new Error(`${place}: ${strange[0]}`);
}

/**
 * What has to be read, with its place and size: all words, his large photo, and everything in ink, red or orange. In
 * these are the ring, the letters of tape and the date, and nothing that belongs to a night.
 */
function toRead(orders) {
  const read = [];
  const colours = ['#17131A', '#FF1F1F', orange];
  const before = [];
  let now = {};
  let path = [];
  for (const { name, values, at } of orders) {
    if (name === 'save') before.push({ ...now });
    else if (name === 'restore') now = before.pop() ?? {};
    else if (name === 'beginPath') path = [];
    else if (/^(fillStyle|strokeStyle|lineWidth|font|textAlign)$/.test(name)) now[name] = values[0];
    else if (/^(moveTo|lineTo|arc|ellipse|rect|roundRect|quadraticCurveTo)$/.test(name)) path.push([name, ...values]);
    if (!/^(fill|stroke|fillText)$/.test(name)) continue;
    const place = [at.a, at.b, at.c, at.d, at.e, at.f];
    const { fillStyle, strokeStyle, lineWidth, font, textAlign } = now;
    if (name === 'fillText') read.push([...values, fillStyle, font, textAlign, place]);
    else if (name === 'fill' && colours.includes(fillStyle)) read.push([fillStyle, path, place]);
    else if (name === 'stroke' && colours.includes(strokeStyle)) read.push([strokeStyle, lineWidth, path, place]);
  }
  for (const photo of photosIn(orders)) read.push([photo.width, photo.middle, ...allWords(photo.copied)]);
  return read;
}

/** With less motion, for both sides. What he counts and what runs out may move, and the picture goes along with you. */
function standsStill(place, orders, life) {
  // His feet are where they are at rest, and his body isn't leaning.
  for (const foot of [[604, 724], [996, 724], [800, 690]]) {
    const stands = orders.some(({ name, values }) => name === 'lineTo' && `${values}` === `${foot}`);
    if (!stands) throw new Error(`${place}: no foot at ${foot}`);
  }

  // His body only goes up when he holds up a photo, and nothing of him is turned. No burst comes out of his lamp.
  const turns = orders.findIndex(({ name, values }) => name === 'translate' && `${values}` === '800,316');
  const body = orders[turns - 1].values;
  const isUp = body[1] === -44;
  const angle = orders[turns + 1].values[0];
  const burst = orders.some(({ name, values: [value] }) => name === 'fillStyle' && /0\.35 rgb\(255/.test(value));
  same([place, ...body, angle, burst], [place, 0, isUp ? -44 : 0, 0, false]);

  // The ring at your feet stays as wide as it is.
  const rings = orders.filter(({ name, values: [, y, w] }) => name === 'ellipse' && y === 746 && w !== 120);
  same([place, rings.length], [place, 0]);

  // Nothing has another size for a moment. A letter of READ that isn't there yet has none at all.
  const sizes = new Set(orders.filter(({ name }) => name === 'scale').flatMap(({ values }) => values.map(Math.abs)));
  const strange = [...sizes].filter(size => ![0, 1, 1.8, 0.86].includes(size));
  same([place, ...strange], [place]);

  // The photos on the string don't swing.
  orders.forEach(({ name, values: [x] }, i) => {
    if (name !== 'translate' || ![62, 160, 258, 356, 454, 1090, 1188, 1286, 1384, 1482].includes(x)) return;
    const fiftieths = orders[i + 1].values[0] * 50;
    if (orders[i + 1].name === 'rotate') same([place, x, Math.abs(fiftieths % 1) < 1e-9], [place, x, true]);
  });

  // Both rows of trees are moved by the same.
  const rows = orders.filter(({ name, values: [, , , w, h] }) => name === 'drawImage' && w === 1600 && h < 900);
  const places = rows.map(({ values: [, x] }) => x);
  const [far, near] = [places.slice(0, places.length / 2), places.slice(places.length / 2)];
  same([place, rows.length > 0, ...far], [place, true, ...near]);
  same([place, rows.filter(({ values: [, , y] }) => y !== 320 && y !== 40).length], [place, 0]);

  // His picture has its full size at once, and it lies straight.
  for (const { width, turned } of photosIn(orders)) {
    const fits = [life, 472].some(wanted => Math.abs(width - wanted) < 0.1);
    if (!fits || turned) throw new Error(`${place}: a photo is ${width} wide${turned ? ' and turned' : ''}`);
  }

  // You stand on the ground, as large as always.
  const ground = orders.findIndex(({ name, values: [, y] }) => name === 'translate' && y === 740);
  const isThere = orders.some(({ values: [value] }) => value === yourFur);
  if (!isThere) return;
  same([place, ground >= 0, orders[ground + 1]?.values.map(Math.abs)], [place, true, [1.8, 1.8]]);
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

/** How many of all its runs C# still has. */
async function runsKept(page) {
  const { step } = await page.use('rules.js');
  return page.runs.filter(run => {
    try {
      step(run, 0);
      return true;
    } catch {
      return false;
    }
  }).length;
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

/** Starts a run without moving, from the show or from the card. */
function startAsRecorded(page) {
  startRun(page);
  release(page);
}

/**
 * Plays a run that has just begun up to its card, with every key of a recorded one at its very step. `look` gets each
 * picture on the way.
 */
function playToTheCard(page, file, look) {
  const { scene } = page.game;
  page.unread = !look;

  // Half a step more than needed, so that rounding never costs a whole one.
  passTime(page, 1 / 240);
  for (let pictures = 0; page.game.screen !== 'card'; pictures++) {
    if (pictures === 4000) throw new Error(`${file.name} doesn't end`);
    const played = Math.round((scene.clock - 2.4) * 120);
    const key = played < 0 ? 0 : keyAt(file, played + 1);
    const change = file.keys.find(([step]) => step > played + 1)?.[0] ?? Infinity;
    release(page);

    // Somebody who stands still for a whole run would not be there any more.
    press(page, codes[key || 1]);
    if (!key) release(page);
    const picture = passTime(page, Math.min(6, played < 0 ? -played : change - played - 1) / 120);
    look?.(picture);
  }
  release(page);
  page.unread = false;
}

/** What the rules say about a recorded run, asked in this window and not in the page's. */
function cardOf({ newRun, step, card, drop }, file) {
  const run = newRun(0);
  for (let number = 1; !run.over; number++) step(run, keyAt(file, number));
  const said = card(run);
  drop(run);
  return said;
}

/** The name lies there in pale letters, and those you have earned in ink on top of them. */
function checkName(place, orders, word, on = { READ: '2345', UNREAD: '012345', UNREADABLE: '0123456789' }[word]) {
  const inkOfTheTape = '#17131A';
  const strips = { '#E4E3E6': Array(10).fill(0), [inkOfTheTape]: Array(10).fill(0) };
  let corners = 0;
  let colour;
  for (const { canvas, name, values, at } of orders) {
    if (name === 'beginPath') corners = 0;
    if (name === 'moveTo' || name === 'lineTo') corners++;
    if (name === 'fillStyle') [colour] = values;

    // A strip of tape has torn ends, and nothing else on the card has thirteen corners.
    if (name !== 'fill' || corners !== 13 || !(at.a || at.b)) continue;
    const letter = Math.floor((at.e * 1600 / canvas.width - 317 + 15) / (5.75 * 104 / 6));
    if (strips[colour]) strips[colour][letter]++;
    const height = at.f * 1600 / canvas.width;
    if (height < 260 || height > 384) throw new Error(`${place}: a strip of the name at ${height}`);
  }
  const perLetter = [3, 3, 5, 4, 3, 6, 3, 10, 2, 4];
  const earned = perLetter.map((count, i) => [...on].map(Number).includes(i) ? count : 0);
  same([place, strips['#E4E3E6'], strips[inkOfTheTape]], [place, perLetter, earned]);
}

/** Each word of a picture with the room that it takes. `width` is without the size in which it's being slapped on. */
function placesOfWords(page, orders) {
  const pen = document.createElement('canvas').getContext('2d');
  const before = [];
  let now = {};
  const places = [];
  for (const { canvas, name, values, at } of orders) {
    if (name === 'save') before.push({ ...now });
    if (name === 'restore') now = before.pop() ?? {};
    if (name === 'font' || name === 'textAlign') now[name] = values[0];
    if (name !== 'fillText') continue;
    const [text, x, y] = values;
    pen.font = page.widerFont ? now.font.replace(/"Avenir Next".*/, widerFont) : now.font;
    const { width } = pen.measureText(text);
    const unit = canvas.width / 1600;
    const size = parseFloat(now.font.split(' ')[1]) * at.d / unit;
    const left = (at.a * (x - width * { left: 0, center: 0.5, right: 1 }[now.textAlign]) + at.c * y + at.e) / unit;
    const line = (at.b * x + at.d * y + at.f) / unit;
    const right = left + width * at.a / unit;

    // Digits end on the line. Only a comma goes a little below it, and it may touch a photo.
    const below = /^[\d,]+$/.test(text) ? 0 : 0.2 * size;
    places.push({ text, width, left, right, top: line - 0.72 * size, bottom: line + below });
  }
  return places;
}

/** The card goes from 220 to 1380 and from 232 to 848. Nothing leaves it, and nothing lies over something else. */
function checkPlacesOnTheCard(place, orders, photos, page) {
  const places = [
    ...placesOfWords(page, orders),
    ...photos.map(({ middle, height, width }, i) => ({
      text: `picture ${i}`,
      left: middle - width / 2,
      right: middle + width / 2,
      top: height - 0.67 * width,
      bottom: height + 0.67 * width,
    })),
  ];
  for (const [i, { text, left, right, top, bottom }] of places.entries()) {
    const inside = left >= 232 && right <= 1368 && top >= 244 && bottom <= 836;
    if (!inside) throw new Error(`${place}: "${text}" from ${left} to ${right}, ${top} to ${bottom}`);
    const under = places.slice(i + 1).find(other => {
      return other.left < right && other.right > left && other.top < bottom && other.bottom > top;
    });
    if (under) throw new Error(`${place}: "${text}" and "${under.text}" lie over each other`);
  }
}

/** Opens the replay from the card, leaves it again in every way there is, and looks whether the card is as it was. */
function checkWayBack(page, open, buttons) {
  const { game, document: { body, activeElement } } = page;
  same(activeElement, body);
  const { words } = passTime(page, 0.5);
  const back = [
    ...['ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'KeyQ', 'Escape'].map(code => () => press(page, code)),
    () => page.document.querySelector('canvas').click(),
  ];
  for (const [i, goBack] of back.entries()) {
    // Whoever has come with the keyboard may have the focus on one of the buttons. A click gives it to its button too,
    // but with the mouse nobody sees it there, and then the space bar would open the replay again.
    const focused = [null, ...buttons][i % 3];
    focused?.focus();
    if (focused || i % 2) open();
    else {
      buttons[1].focus();
      buttons[1].dispatchEvent(new page.MouseEvent('click', { detail: 1, bubbles: true }));
    }
    for (const code of ['ArrowRight', 'KeyD']) press(page, code, false);
    same([i, game.screen, page.document.activeElement === body], [i, 'replay', true]);

    // Whoever presses twice would miss it.
    passTime(page, 0.28);
    press(page, 'KeyQ');
    passTime(page, 0.04);
    const others = ['ShiftLeft', 'ControlLeft', 'AltLeft', 'MetaLeft', 'Tab', 'F2', 'F11', 'AudioVolumeUp'];
    for (const code of others) press(page, code);
    press(page, 'ArrowRight', true, { repeat: true });
    same([i, game.screen, ...buttons.map(button => button.checkVisibility())], [i, 'replay', false, false]);

    // The button that gets the focus must not get the key too.
    const event = goBack();
    for (const code of ['ArrowLeft', 'ArrowRight']) press(page, code, false);
    same([i, event?.defaultPrevented ?? true, game.screen], [i, true, 'card']);
    same([i, page.document.activeElement === (focused ?? body)], [i, true]);
    page.document.activeElement.blur();

    // And whoever presses twice here would go on without having seen the card.
    for (const code of ['ArrowLeft', 'ArrowRight']) {
      press(page, code);
      press(page, code, false);
    }
    buttons[0].click();
    const picture = passTime(page, 1 / 60);
    same([i, game.screen, ...picture.words, picture.notes.length], [i, 'card', ...words, 0]);
    same([i, photosIn(picture.orders, 10).length], [i, game.card.taken]);
    const shown = buttons.map(button => page.getComputedStyle(button).opacity + button.checkVisibility());
    same([i, ...shown], [i, '1true', '1true']);
    passTime(page, 0.35);
  }
}

/** How long the replay takes at full speed: his pictures in normal time, and the rest eight times as fast. */
function lengthOfTheReplay({ newRun, step, drop }, file, from, normal, calm) {
  const run = newRun(0);
  let seconds = 0;
  for (let number = 1; !run.over; number++) {
    const slow = normal(run.time) || run.pause > 0;
    if (run.time >= from) seconds += (slow ? 1 : calm ? 0 : 1 / 8) / 120;
    step(run, keyAt(file, number));
  }
  drop(run);
  return seconds;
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
function checkWarning(place, { orders, words }, { run, scene, calm }, { wait, length, tests }) {
  const warned = run.time - run.shot.time;
  const you = 800 + (run.x - scene.view) * 0.92;

  // With less motion it stays as wide as it is, and the red on it runs out.
  const left = 1 - warned / wait;
  const width = calm ? 120 : 56 + 170 * left;
  const ring = orders.find(({ name, values: [x, y, w, , , from, to] }) => {
    const closes = calm ? Math.abs(to - from - 2 * Math.PI * left) < 0.01 : w < width + 41;
    return name === 'ellipse' && y === 746 && Math.abs(x - you) < 0.01 && w > width - 1 && closes;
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

/**
 * The photos that are wider than those on the line, in units of the stage. A photo is 1.34 times as high as wide. On
 * the card they are smaller.
 */
function photosIn(orders, wider = 100) {
  return orders
    .filter(({ name, values: [, , , w, h] }) => name === 'drawImage' && Math.abs(h / w - 1.34) < 0.01)
    .map(({ canvas, values: [name, x, y, w, h], at, copied }) => ({
      width: w * Math.hypot(at.a, at.b) * 1600 / canvas.width,
      middle: (at.a * (x + w / 2) + at.c * (y + h / 2) + at.e) * 1600 / canvas.width,
      height: (at.b * (x + w / 2) + at.d * (y + h / 2) + at.f) * 1600 / canvas.width,
      turned: at.b !== 0,
      copied,
      name,
    }))
    .filter(({ width }) => width > wider);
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

      // The title has no room for the reason. GitHub's log gets it from here.
      console.error(line.textContent);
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
