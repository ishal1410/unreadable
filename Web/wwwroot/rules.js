import { dotnet } from './_framework/dotnet.js';

// C# gives these names as numbers, so their order has to stay.
// When a shot lands you are in his picture, or out of it, or he took none.
const reports = ['nothing', 'warning', 'in', 'out', 'none', 'over'];

// The first three are also the places.
const deeds = ['on', 'stop', 'back', 'late', 'near'];

/** C# knows a run by a number. Weak, so that a run nobody needs any more doesn't stay here. */
const numberOf = new WeakMap();

let started, runtime, calls, beginning;

/** What the rules own, for whoever draws. It is there as soon as ready() has come back. */
export let numbers;

/** So many seconds does one step play. No call gives this number, but ?check compares it with what C# does. */
export const oneStep = 1 / 120;

/**
 * Starts C# and gives the numbers that the rules own. Whoever asks again gets the same promise, because a second start
 * while C# is still starting breaks both.
 */
export function ready() {
  return started ??= start();
}

async function start() {
  runtime = await dotnet.create();
  calls = (await runtime.getAssemblyExports('Web')).Unreadable.Calls;

  // No call says how a new run stands. One that nobody sees takes a step without a key, and only its clock moves.
  const unseen = newRun(0);
  step(unseen, 0);
  beginning = { ...unseen };

  // C# is slow at whatever it does for the first time, and somebody's first warning would cost a frame or two.
  // So this run goes on to its end and to its card. After 60 s every run is over.
  for (let number = 0; number < 60 * 120; number++) step(unseen, [1, 0, -1, 0][Math.floor(number / 50) % 4]);
  card(unseen);
  drop(unseen);

  const [wait, half, speed, length, tests, unread, unreadable, pause] = calls.Constants();
  numbers = { wait, half, speed, length, tests, unread, unreadable, pause };
  return numbers;
}

/** With a start before 0 you can already walk, but his first warning comes no sooner. */
export function newRun(startsAt) {
  const run = { ...beginning, time: startsAt, shot: null, shots: [] };
  numberOf.set(run, calls.NewRun(startsAt));
  return run;
}

/** Plays one step with the key that is down: -1 for left, 1 for right, 0 for none. Gives back one of the reports. */
export function step(run, key) {
  const [report, time, x, speed, dir, points, pause, next, over] = calls.Step(numberOf.get(run), key);
  Object.assign(run, { key, time, x, speed, dir, points, pause, next, over: over === 1 });
  const happened = reports[report];
  if (happened === 'warning') run.shot = latestShot(run);
  if (['in', 'out', 'none'].includes(happened)) {
    // No new object, so whoever has kept the warning sees how it ended.
    run.shots.push(Object.assign(run.shot, latestShot(run)));
    run.shot = null;
  }
  return happened;
}

/**
 * The open warning, or the shot that has just landed. Before it lands, where and did say 'on', because C# gives 0 for
 * what nobody knows yet.
 */
function latestShot(run) {
  const [
    time, x, dir, moving, on, stop, back, guess, sure, test, fired, middleOn, middleStop, middleBack, aim,
    end, far, where, did, late, hit, points,
  ] = calls.Shot(numberOf.get(run));
  return {
    time,
    x,
    dir,
    moving: moving === 1,
    chance: { on, stop, back },
    guess: deeds[guess],
    sure: sure === 1,
    test: test === 1,
    fired: fired === 1,
    middle: { on: middleOn, stop: middleStop, back: middleBack },
    aim,
    end,
    far,
    where: deeds[where],
    did: deeds[did],
    late: late === 1,
    hit: hit === 1,
    points,
  };
}

/** What the card says after the run. C# gives all of it as text. */
export function card(run) {
  const [word, points, sharp, taken, ...lines] = calls.Card(numberOf.get(run));
  return { word, points: Number(points), sharp: Number(sharp), taken: Number(taken), lines };
}

/** C# keeps a run until somebody drops it. What the run knows by then can still be read. */
export function drop(run) {
  calls.Drop(numberOf.get(run));
}

/** How many bytes C# holds. The browser hands them out in large pieces. */
export function memory() {
  return runtime.localHeapViewU8().byteLength;
}
