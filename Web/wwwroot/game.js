// A run for the player: the keys, the clock, the screens, and when something is heard. And the same run in a second
// window for the line, which plays the same keys. The rules are in C#, and what it looks and sounds like is in look.js.
//
// Nothing in the player's window may depend on what he expects before a shot has landed. The player could see or hear
// it.
import { ready, numbers, newRun, step, drop, memory, oneStep } from './rules.js';
import { stage, setNight, newScene, moveScene, drawRun, drawTitle, drawCard, wakeSound, play } from './look.js';

/** A run begins this long before 0, for the 3, 2, 1. */
const countStart = -2.4;

/** However long the browser was away, no more than this counts between two pictures. */
const longestGap = 0.05;

const ways = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

const canvas = document.querySelector('canvas');
const slowButton = document.querySelector('#slow');

/** Whose window this is: 'player' or 'line'. */
const { side } = document.documentElement.dataset;
const forLine = side === 'line';

/** Between the two windows. Each gets what the other kind says and leaves the rest alone. */
const channel = new BroadcastChannel('unreadable');

/** 'show', 'count', 'run', 'look back' or 'card', and for how many seconds it has been there. */
let screen, shown;

let night;
let run = null;
let scene = null;
let slow = false;
let errors = 0;

/** The keys that are down, in the order in which they went down. In the player's window only those of the four. */
let down = [];

/** For so many seconds nobody has touched them. */
let alone = 0;

/** Somebody wants to play, but C# isn't ready yet. */
let wanted = false;

/** When the last picture was drawn, and the time of the run that hasn't been played yet. */
let last, owed;

/** The last digit of the count whose beep could be heard. */
let heard;

/** The key of every step of the run, and how many of them the line knows. */
let played, told;

/**
 * The scene of the same run once more. At each warning it waits until the shot has landed, because the look back begins
 * there. Nobody needs it after the first READ.
 */
let past = null;

/** How many steps of the run it has played. */
let pastSteps;

/** The line has said hello and waits for the answer. */
let asked = false;

/** For so many seconds the player's window has said nothing. Null if it has since the last picture. */
let silent = 0;

/** Seconds since the last message that goes out once a second. */
let sinceMessage = 0;

/** The line's pictures since the last count began: how many, how many came late, and the longest gap in ms. */
let counted = { pictures: 0, late: 0, slowest: 0 };

/** This window was hidden and has drawn nothing since. */
let wasHidden = false;

window.game = {
  get screen() { return screen; },
  get run() { return run; },
  get scene() { return scene; },
  get slow() { return slow; },
  get night() { return night; },
  get errors() { return errors; },
  build: undefined,
};

addEventListener('error', () => errors++);
addEventListener('unhandledrejection', () => errors++);
addEventListener('keydown', keyDown);
addEventListener('keyup', ({ code }) => keyUp(code));
addEventListener('blur', letGo);
addEventListener('pagehide', letGo);
document.addEventListener('visibilitychange', () => { wasHidden ||= !document.hidden; });
slowButton.addEventListener('click', () => setSlow(!slow));
channel.addEventListener('message', ({ data }) => forLine ? fromThePlayer(data) : fromTheLine(data));

stage(canvas);
changeNight('cloud9');
show('show');
requestAnimationFrame(picture);
if (!forLine) wakeSound();
ready().then(() => { if (forLine) sayHello(); });

// ---- The keys ----

function keyDown(event) {
  const { code, repeat } = event;
  if (event.ctrlKey || event.altKey || event.metaKey) return;

  // The arrows would scroll the page.
  if (code in ways) event.preventDefault();
  if (!forLine) {
    press(code, repeat);
    return;
  }
  hold(code, repeat);
  tell({ key: code, down: true, repeat });
}

/** A key for the player, from this window or from the line's. */
function press(code, repeat) {
  if (!repeat) wakeSound();
  if (!(code in ways)) return;
  hold(code, repeat);
  if (repeat) return;

  // Right after a run you may still be running.
  if (screen === 'show' || screen === 'card' && shown >= 1.4) wanted = true;
  if (wanted && numbers) begin();
}

function hold(code, repeat) {
  // A repeat is news only if the key went down in the other window.
  if (repeat && down.includes(code)) return;

  // It may be in there already, if it went up where this window couldn't notice.
  down = [...down.filter(other => other !== code), code];
  alone = 0;
}

function keyUp(code) {
  if (forLine) tell({ key: code, down: false, repeat: false });
  if (!down.includes(code)) return;
  down = down.filter(other => other !== code);
  alone = 0;
}

/** From now on another window gets the keys, also the one that is still down. Or this one is being closed. */
function letGo() {
  if (forLine) down.forEach(keyUp);
  down = [];
}

/** The last one pressed wins: -1 for left, 1 for right, 0 for none. */
function keyNow() {
  return ways[down.at(-1)] ?? 0;
}

// ---- The screens ----

function show(name) {
  screen = name;
  shown = 0;
  document.body.dataset.screen = name;
  if (!forLine) tellScreen();
}

function begin() {
  wanted = false;

  // From the card on somebody else may be playing, and the button is only on the title.
  if (screen !== 'show') setSlow(false);
  past = newScene(newRun(countStart));
  pastSteps = 0;
  played = [];
  told = 0;
  owed = 0;
  heard = 0;

  // Otherwise the space bar would still press "Slower".
  slowButton.blur();
  startRun(countStart);
  tellRun();
}

function startRun(startsAt) {
  run = newRun(startsAt);
  scene = newScene(run);
  counted = { pictures: 0, late: 0, slowest: 0 };
  show('count');
}

/** After the steps of a picture or a message. */
function nextScreen() {
  if (screen === 'count' && run.time >= 0) show('run');
  if (!run.over) return;
  dropRun();
  show('card');
}

/** Nobody is there any more. */
function backToTheShow() {
  dropRun();
  run = null;
  scene = null;
  setSlow(false);
  show('show');
}

/** Dropping one twice does no harm. */
function dropRun() {
  if (run) drop(run);
  dropPast();
}

function dropPast() {
  if (past) drop(past.run);
  past = null;
}

function changeNight(name) {
  night = name;
  setNight(name);
}

function setSlow(on) {
  slow = on;
  slowButton.setAttribute('aria-pressed', on);
}

// ---- One picture ----

function picture(now) {
  // First, so that an error in this picture doesn't stop the next one.
  requestAnimationFrame(picture);
  const gap = (now - (last ?? now)) / 1000;
  const seconds = Math.min(gap, longestGap);
  last = now;
  shown += seconds;
  if (forLine) keepUp(gap);
  else goOn(seconds);
  tellOnceASecond(gap);
  try {
    draw();
  } catch (error) {
    // The pen may still be turned or cut off. With another size the canvas forgets that, and the next picture sets it.
    canvas.width = 0;
    throw error;
  }
}

/** The player's window. */
function goOn(seconds) {
  alone = down.length ? 0 : alone + seconds;
  if (wanted && numbers) begin();

  // Whoever stood still at the end of the run gets as long to read as anybody else. And something may lie on a key.
  if (screen === 'card' && (Math.min(alone, shown) >= 25 || shown >= 90)) backToTheShow();
  if (screen === 'show' || screen === 'card') return;
  if (alone >= 15) backToTheShow();
  else playOn(seconds);
}

/** The line's window. Its steps come with the messages, and here it only notices when there are none. */
function keepUp(gap) {
  countPicture(gap * 1000);

  // However long this window was hidden: if messages came in that time, the player's is still there.
  silent = silent === null ? 0 : silent + gap;
  if (silent >= 3 && screen !== 'show') backToTheShow();
}

function countPicture(gap) {
  // A hidden window gets no pictures, so this gap says nothing about how smoothly it runs.
  if (wasHidden) {
    wasHidden = false;
    return;
  }
  counted.pictures++;
  if (gap > 20) counted.late++;
  counted.slowest = Math.max(counted.slowest, gap);
}

function draw() {
  if (screen === 'show') drawTitle(shown, side);
  else if (screen === 'card') drawCard(run.points, shown, scene.far);
  else if (screen === 'look back') drawRun(past, 'line', { pace: pace(), lookBack: true });
  else drawRun(scene, side, { pace: pace() });
}

function pace() {
  return slow ? 0.7 : 1;
}

/** As many whole steps as fit. What is left over stays for the next picture. */
function playOn(seconds) {
  owed += seconds * pace();
  while (owed >= oneStep && (screen === 'look back' || !run.over)) {
    owed -= oneStep;
    if (screen === 'look back') lookBack();
    else playOneStep();
  }

  // The line sees the shot when the player does, so its keys wait until the look back is over.
  if (screen === 'look back') return;
  tellKeys();
  nextScreen();
}

function playOneStep() {
  const { turns, running } = scene;
  scene.alone = alone;
  played.push(keyNow());
  const happened = playStep(scene, played.at(-1));
  soundsOfTheCount();
  if (happened === 'warning') soundsOfAWarning(scene);
  if (past && scene.landed?.kind === 'read') {
    show('look back');
    soundsOfAWarning(past);
  } else if (['in', 'out', 'none'].includes(happened)) soundsOfAShot();

  // Right when the dust goes up.
  if (scene.turns !== turns) play(running && !scene.running ? 'rustle' : 'scuff');
  if (past && screen !== 'look back') letThePastFollow();
}

function playStep(scene, key) {
  const happened = step(scene.run, key);
  moveScene(scene, happened);
  return happened;
}

function letThePastFollow() {
  while (pastSteps < played.length && !(past.run.shot && run.shot)) playStep(past, played[pastSteps++]);
}

/** The last step is the landing. That one belongs to the run again. */
function lookBack() {
  playStep(past, played[pastSteps++]);
  if (pastSteps < played.length - 1) return;
  dropPast();
  show('run');
  soundsOfAShot();
}

// ---- What the two windows say to each other ----

function tell(message) {
  channel.postMessage(message);
}

function fromTheLine({ hello, key, down: goesDown, repeat }) {
  if (hello && run) tellRun();
  else if (hello) tellScreen();
  if (key && goesDown) press(key, repeat);
  else if (key) keyUp(key);
}

/** All that the line may know by now. A window that joins plays it in one go. */
function tellRun() {
  tell({ run: { startsAt: countStart, night, slow, keys: played.slice(0, told) } });
}

function tellKeys() {
  const keys = played.slice(told);

  // Before the message, because its answer may ask for all of them.
  told = played.length;
  if (keys.length) tell({ keys });
}

function tellScreen() {
  if (screen === 'show' || screen === 'card') tell({ screen: { name: screen, night } });
}

function fromThePlayer({ run: begun, keys, screen: other }) {
  if (!begun && !keys && !other) return;
  silent = null;

  // As soon as C# is there, hello brings all of it.
  if (!numbers) return;
  if (begun || other?.name === 'show') asked = false;
  if (begun) follow(begun);
  else if (other?.name === 'show') followToTheShow(other);
  else if (keys && (screen === 'count' || screen === 'run')) playKeys(keys);
  else if (keys || screen !== 'card') sayHello();
}

/** It can't place what has come, or it is new here. */
function sayHello() {
  if (asked) return;
  asked = true;
  tell({ hello: true });
}

function follow(begun) {
  dropRun();
  changeNight(begun.night);
  setSlow(begun.slow);
  startRun(begun.startsAt);
  playKeys(begun.keys);
}

function followToTheShow(other) {
  changeNight(other.night);
  if (screen !== 'show') backToTheShow();
}

function playKeys(keys) {
  for (const key of keys) playStep(scene, key);
  nextScreen();
}

function tellOnceASecond(gap) {
  sinceMessage += gap;
  if (sinceMessage < 1) return;
  sinceMessage %= 1;
  if (forLine) tellHowItGoes();
  else tellScreen();
}

function tellHowItGoes() {
  // Without C# there is no memory to ask for.
  if (!numbers) return;
  const bytes = memory() + (performance.memory?.usedJSHeapSize ?? 0);
  tell({ here: { ...counted, memory: bytes / 1e6, errors } });
}

// ---- When something is heard ----

/** The first key wakes the sound, and that takes a moment. So a beep is tried again until it is heard. */
function soundsOfTheCount() {
  if (scene.digit && scene.digit !== heard && play('count', scene.digit)) heard = scene.digit;
}

/** The same for every warning, whatever he expects. */
function soundsOfAWarning({ run, sky }) {
  play('warn', 1 / pace());
  play('bar', run.shots.length, 1 / pace(), sky.colour === 2);
}

function soundsOfAShot() {
  const { kind, pause, shot } = scene.landed;
  if (kind === 'none') {
    play('click');
    return;
  }
  play('shot');
  if (kind === 'read') play('read', pause / numbers.pause / pace());
  if (kind !== 'unread') return;
  play('away', Math.min(Math.max((shot.points - 75) / 125, 0), 1));
  play('unread');
}
