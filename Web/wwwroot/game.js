// A run for the player: the keys, the clock, the screens, and when something is heard. The rules are in C#, and what it
// looks and sounds like is in look.js.
//
// Nothing here may depend on what he expects before a shot has landed. The player could see or hear it.
import { ready, numbers, newRun, step, drop, oneStep } from './rules.js';
import { stage, setNight, newScene, moveScene, drawRun, drawTitle, drawCard, wakeSound, play } from './look.js';

/** A run begins this long before 0, for the 3, 2, 1. */
const countStart = -2.4;

/** However long the browser was away, no more than this counts between two pictures. */
const longestGap = 0.05;

const ways = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

const canvas = document.querySelector('canvas');
const slowButton = document.querySelector('#slow');

/** 'show', 'count', 'run' or 'card', and for how many seconds it has been there. */
let screen, shown;

let run = null;
let scene = null;
let slow = false;
let errors = 0;

/** Those of the four keys that are down, in the order in which they went down. */
let down = [];

/** For so many seconds nobody has touched them. */
let alone = 0;

/** Somebody wants to play, but C# isn't ready yet. */
let wanted = false;

/** When the last picture was drawn, and the time of the run that hasn't been played yet. */
let last, owed;

/** The last digit of the count whose beep could be heard. */
let heard;

window.game = {
  get screen() { return screen; },
  get run() { return run; },
  get scene() { return scene; },
  get slow() { return slow; },
  get errors() { return errors; },
  build: undefined,
};

addEventListener('error', () => errors++);
addEventListener('unhandledrejection', () => errors++);
addEventListener('keydown', keyDown);
addEventListener('keyup', ({ code }) => keyUp(code));
addEventListener('blur', () => { down = []; });
slowButton.addEventListener('click', () => setSlow(!slow));

stage(canvas);
setNight('cloud9');
show('show');
requestAnimationFrame(picture);
wakeSound();
ready();

// ---- The keys ----

function keyDown(event) {
  if (!event.repeat) wakeSound();
  if (!(event.code in ways) || event.ctrlKey || event.altKey || event.metaKey) return;

  // The arrows would scroll the page.
  event.preventDefault();
  if (event.repeat) return;

  // It may be in there already, if it went up where this window couldn't notice.
  down = [...down.filter(other => other !== event.code), event.code];
  alone = 0;

  // Right after a run you may still be running.
  if (screen === 'show' || screen === 'card' && shown >= 1.4) wanted = true;
  if (wanted && numbers) begin();
}

function keyUp(code) {
  if (!down.includes(code)) return;
  down = down.filter(other => other !== code);
  alone = 0;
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
}

function begin() {
  wanted = false;

  // From the card on somebody else may be playing, and the button is only on the title.
  if (screen !== 'show') setSlow(false);
  run = newRun(countStart);
  scene = newScene(run);
  owed = 0;
  heard = 0;

  // Otherwise the space bar would still press "Slower".
  slowButton.blur();
  show('count');
}

/** Nobody is there any more. */
function backToTheShow() {
  // After its end a run has already been dropped.
  if (screen !== 'card') drop(run);
  run = null;
  scene = null;
  setSlow(false);
  show('show');
}

function setSlow(on) {
  slow = on;
  slowButton.setAttribute('aria-pressed', on);
}

// ---- One picture ----

function picture(now) {
  // First, so that an error in this picture doesn't stop the next one.
  requestAnimationFrame(picture);
  const seconds = Math.min((now - (last ?? now)) / 1000, longestGap);
  last = now;
  shown += seconds;
  alone = down.length ? 0 : alone + seconds;
  if (wanted && numbers) begin();

  // Whoever stood still at the end of the run gets as long to read as anybody else. And something may lie on a key.
  if (screen === 'card' && (Math.min(alone, shown) >= 25 || shown >= 90)) backToTheShow();
  if (screen === 'count' || screen === 'run') {
    if (alone >= 15) backToTheShow();
    else playOn(seconds);
  }
  try {
    draw();
  } catch (error) {
    // The pen may still be turned or cut off. With another size the canvas forgets that, and the next picture sets it.
    canvas.width = 0;
    throw error;
  }
}

function draw() {
  if (screen === 'show') drawTitle(shown);
  else if (screen === 'card') drawCard(run.points, shown, scene.far);
  else drawRun(scene, 'player', { pace: pace() });
}

function pace() {
  return slow ? 0.7 : 1;
}

/** As many whole steps as fit. What is left over stays for the next picture. */
function playOn(seconds) {
  scene.alone = alone;
  owed += seconds * pace();
  while (owed >= oneStep && !run.over) {
    owed -= oneStep;
    const { turns, running } = scene;
    const happened = step(run, keyNow());
    moveScene(scene, happened);
    soundsOfTheCount();
    if (happened === 'warning') soundsOfAWarning();
    if (['in', 'out', 'none'].includes(happened)) soundsOfAShot();

    // Right when the dust goes up.
    if (scene.turns !== turns) play(running && !scene.running ? 'rustle' : 'scuff');
  }
  if (screen === 'count' && run.time >= 0) show('run');
  if (!run.over) return;
  drop(run);
  show('card');
}

// ---- When something is heard ----

/** The first key wakes the sound, and that takes a moment. So a beep is tried again until it is heard. */
function soundsOfTheCount() {
  if (scene.digit && scene.digit !== heard && play('count', scene.digit)) heard = scene.digit;
}

/** The same for every warning, whatever he expects. */
function soundsOfAWarning() {
  play('warn', 1 / pace());
  play('bar', run.shots.length, 1 / pace(), scene.sky.colour === 2);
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
