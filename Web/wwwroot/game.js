// A run for the player: the keys, the clock, the screens, and when something is heard. After it come the card and the
// replay, and the show while nobody plays. And the same in a second window for the line, which plays the same keys. The
// rules are in C#, and what it looks and sounds like is in look.js.
//
// Nothing in the player's window may depend on what he expects before a shot has landed. The player could see or hear
// it. The replay shows it, but by then the run is over.
import { ready, numbers, newRun, step, card as cardOf, drop, memory, oneStep } from './rules.js';
import {
  stage, nightNames, placeOf, setNight, newScene, moveScene, drawRun, drawTitle, drawHoldStill, drawCard, picturesOf,
  buttonsOfTheCard, soundsOfTheCard, withComma, titleLength, jokeLength, flashAt, cardAnswers, cardAtRest, wakeSound,
  play,
} from './look.js';

/** A run begins this long before 0, for the 3, 2, 1. */
const countStart = -2.4;

/** However long the browser was away, no more than this counts between two pictures. */
const longestGap = 0.05;

/**
 * The show plays these in turn. Each is a recorded run, of which only the steps from `from` to `to` are seen. Its keys
 * are pairs: from this step on, this key is down.
 */
const pieces = [
  {
    from: 2800,
    to: 3502,
    keys: [
      [1, 1], [162, 0], [900, 1], [1054, 0], [1201, 1], [1553, 0], [1711, -1], [1891, 0], [2725, -1], [2898, 0],
      [3113, 1],
    ],
  },
  { from: 3113, to: 3816, keys: [[1, 1], [329, 0], [1226, 1], [1838, -1], [2688, 1], [3064, 0], [3426, 1]] },
  {
    from: 3230,
    to: 3933,
    keys: [
      [1, 1], [300, 0], [486, 1], [681, 0], [1182, -1], [1345, 0], [1531, -1], [1698, 1], [1870, 0], [2505, 1],
      [2669, 0], [3171, -1], [3309, 0], [3741, 1],
    ],
  },
];

/** What a step gives back when a shot has landed. */
const landings = ['in', 'out', 'none'];

/** The steps before `from` take too long for one picture. */
const stepsPerPicture = 100;

const ways = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

/** What the card does at a key. */
const answers = {
  ArrowLeft: begin, KeyA: begin, Space: begin, Enter: begin, NumpadEnter: begin,
  ArrowRight: beginReplay, KeyD: beginReplay,
};

/** They do nothing by themselves, or something in the browser. So they aren't "any key". */
const notAnyKey = /^(Control|Shift|Alt|Meta|Tab|F\d|Audio|Volume)/;

/** What lies between his pictures is so many times as fast in the replay. */
const timesAsFast = 8;

/** Whoever presses twice would miss the replay, or the card after it. */
const pressesTwice = 0.3;

const canvas = document.querySelector('canvas');
const slowButton = document.querySelector('#slow');
const calmButton = document.querySelector('#calm');

/** On the card: to the next run, and to the replay. */
const againButton = document.querySelector('#again');
const crowdButton = document.querySelector('#crowd');
const cardButtons = [againButton, crowdButton];

/** What the card says, for whoever can't see it. */
const readOut = document.querySelector('#told');

/** What the system says about motion. */
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** Whose window this is: 'player' or 'line'. */
const { side } = document.documentElement.dataset;
const forLine = side === 'line';

/** Between the two windows. Each gets what the other kind says and leaves the rest alone. */
const channel = new BroadcastChannel('unreadable');

/** 'show', 'count', 'run', 'look back', 'card' or 'replay', and for how many seconds it has been there. */
let screen, shown;

/**
 * Where the show is: 'title', 'piece' or 'joke', for how many seconds, and which of the pieces is on or comes next.
 * `far` is how far the trees have moved on the title and in the joke. The title `closes` if the piece can follow.
 */
const show = { part: 'title', seconds: 0, piece: 0, far: 0, closes: false };

/** The scene of that piece, and how many of its steps it has played. Null until it gets prepared. */
let piece = null;

let night;
let run = null;
let scene = null;

/** What the rules say about the run that is over, until the next one. */
let card = null;

/** What the card still has to play, as soundsOfTheCard() gives it. */
let sounds = [];

/** From this time of the card on it answers. */
let answersFrom;

/** The button that had the focus when the replay began. */
let focused;

let slow = false;
let calm = false;
let errors = 0;

/** Somebody plays with a finger, so the two keys mean nothing. */
let touch = matchMedia('(pointer: coarse)').matches;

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
 * there. Nobody needs it after the first READ, until the replay makes a new one.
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
  get scene() { return screen === 'replay' ? past : scene; },
  get card() { return card; },
  get slow() { return slow; },
  get calm() { return calm; },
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
addEventListener('pointerdown', ({ pointerType }) => { touch = pointerType === 'touch'; });
for (const sign of ['keydown', 'pointerdown', 'pointermove']) addEventListener(sign, somebodyIsThere);
slowButton.addEventListener('click', () => {
  setSlow(!slow);
  tellScreen();
});
calmButton.addEventListener('click', () => changeCalm(!calm));
againButton.addEventListener('click', () => answer(begin));
crowdButton.addEventListener('click', ({ detail }) => {
  // A click of the mouse gives it the focus, and nobody sees that. The space bar would open the replay again.
  if (detail) crowdButton.blur();
  answer(beginReplay);
});
canvas.addEventListener('click', leaveReplay);

// Both switches hold for a whole run.
lessMotion.addEventListener('change', () => { if (screen === 'show') changeCalm(lessMotion.matches); });
channel.addEventListener('message', ({ data }) => forLine ? fromThePlayer(data) : fromTheLine(data));

stage(canvas);
changeNight(nextNight());
setCalm(lessMotion.matches);
showTitle();
changeScreen('show');
requestAnimationFrame(picture);
if (!forLine) wakeSound();
ready().then(() => { if (forLine) sayHello(); });

// ---- The keys ----

function keyDown(event) {
  const { code, repeat } = event;
  if (event.ctrlKey || event.altKey || event.metaKey) return;

  // The browser presses the button that has the focus, but not over and over while the key stays down.
  const pressesAButton = /Space|Enter/.test(code) && cardButtons.includes(document.activeElement);
  if (pressesAButton && !repeat) return;

  // The arrows would scroll the page, and a key that leaves the replay would press a button of the card.
  const isOurs = code in ways || screen === 'card' && code in answers || screen === 'replay' && !notAnyKey.test(code);
  if (isOurs) event.preventDefault();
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
  somebodyIsThere();
  if (code in ways) hold(code, repeat);
  if (repeat) return;
  if (screen === 'card') answer(answers[code]);
  else if (screen === 'replay' && !notAnyKey.test(code)) leaveReplay();
  else if (screen === 'show' && code in ways) wanted = true;
  if (wanted && numbers) begin();
}

/** Right after a run you may still be running, so the card waits a moment. */
function answer(what) {
  if (screen === 'card' && shown >= answersFrom) what?.();
}

/** Whoever does anything at all on the card is still reading it. In a run only the keys count. */
function somebodyIsThere() {
  if (screen === 'card') alone = 0;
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

function changeScreen(name, seconds = 0) {
  screen = name;
  shown = seconds;
  document.body.dataset.screen = name;
  moveButtons();
  tellScreen();
}

function begin() {
  wanted = false;

  // From the card on somebody else may be playing, and the buttons are only on the show.
  if (screen === 'card') nextVisitor();
  past = newScene(newRun(countStart));
  pastSteps = 0;
  played = [];
  told = 0;
  owed = 0;
  heard = 0;

  // Otherwise the space bar would still press a button.
  document.activeElement?.blur();
  startRun(countStart);
  tellRun();
}

function startRun(startsAt) {
  setCard(null);
  run = newRun(startsAt);
  scene = newScene(run);
  counted = { pictures: 0, late: 0, slowest: 0 };

  // The show begins with it when it comes back.
  showTitle();
  changeScreen('count');
}

/** After the steps of a picture or a message. */
function nextScreen() {
  if (screen === 'count' && run.time >= 0) changeScreen('run');
  if (!run.over) return;
  setCard(cardOf(run));
  sounds = soundsOfTheCard(card);
  answersFrom = cardAnswers;
  dropRun();
  changeScreen('card');
}

function setCard(given) {
  card = given;
  readOut.textContent = card ? `${card.word}. ${withComma(card.points)} points. ${card.lines.join(' ')}` : '';
}

/** Nobody is there any more. */
function backToTheShow() {
  dropRun();
  run = null;
  scene = null;
  setCard(null);
  nextVisitor();
  changeScreen('show');
}

/** Nothing of the last one is left. */
function nextVisitor() {
  setSlow(false);
  setCalm(lessMotion.matches);
  changeNight(nextNight());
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

/** The one after this, if it is on. Round again, and it stays if it is the only one. */
function nextNight() {
  const on = nightsThatAreOn();
  const after = nightNames.indexOf(night) + 1;
  return [...nightNames.slice(after), ...nightNames.slice(0, after)].find(name => on.includes(name));
}

/** The address can keep one, and the staff can choose. */
function nightsThatAreOn() {
  const kept = new URLSearchParams(location.search).get('night');
  if (nightNames.includes(kept)) return [kept];
  try {
    const chosen = JSON.parse(localStorage.getItem('unreadable nights'));
    const on = nightNames.filter(name => Array.isArray(chosen) && chosen.includes(name));
    if (on.length) return on;
  } catch {
    // It holds something else, or this browser keeps nothing.
  }
  return nightNames;
}

function setSlow(on) {
  slow = on;
  slowButton.setAttribute('aria-pressed', on);
}

function setCalm(on) {
  calm = on;
  calmButton.setAttribute('aria-pressed', on);
}

/** With less motion the show is another one, so it begins anew. */
function changeCalm(on) {
  if (on === calm) return;
  setCalm(on);
  if (screen !== 'show') return;
  showTitle();
  tellScreen();
}

// ---- The card ----

/** Only the player has the two buttons. They come up with the card, by the clock of the game. */
function moveButtons() {
  const up = screen === 'card' && !forLine ? buttonsOfTheCard(shown, calm) : 0;
  const isNew = up > 0 && againButton.hidden;
  for (const button of cardButtons) {
    button.hidden = !up;
    button.style.opacity = up;
    button.style.translate = `0 ${1.4 * (1 - up)}cqw`;
  }
  if (!isNew) return;
  const next = nextNight();
  againButton.firstElementChild.textContent = `${next === night ? 'Back' : 'On'} to ${placeOf(next)}`;
  cardButtons.forEach(fitWords);
}

/** The words get smaller if they would leave the button. On each side half an em stays free. */
function fitWords(button) {
  button.style.removeProperty('--fit');
  const em = parseFloat(getComputedStyle(button).fontSize);
  const fit = button.clientWidth / (button.firstElementChild.offsetWidth + em);
  if (fit < 1) button.style.setProperty('--fit', fit);
}

function playTheCard() {
  while (sounds[0]?.[0] <= shown) {
    const [, name, ...given] = sounds.shift();
    play(name, ...given);
  }
}

// ---- The replay ----
// The run once more, from the side of the line. Only the player's window has it.

/** Shortly before the first picture that he was sure of. */
function beginReplay() {
  const { time } = run.shots.find(({ sure }) => sure);
  focused = cardButtons.find(button => button === document.activeElement);
  focused?.blur();
  past = newScene(newRun(countStart));
  pastSteps = 0;
  owed = 0;
  while (past.run.time < time - 0.4) playStep(past, played[pastSteps++]);
  changeScreen('replay');
}

function leaveReplay() {
  if (screen === 'replay' && shown >= pressesTwice) endReplay();
}

/** Back to the card. All of it is there at once, and nothing of it is heard again. */
function endReplay() {
  dropPast();
  sounds = [];
  alone = 0;
  answersFrom = cardAtRest + pressesTwice;
  changeScreen('card', cardAtRest);
  focused?.focus();
}

function goOnWithTheReplay(seconds) {
  owed += seconds * pace();
  while (pastSteps < played.length) {
    const takes = lengthOfTheNextStep();
    if (owed < takes) return;
    owed -= takes;
    replayOneStep();
  }
  endReplay();
}

/** With less motion the fast parts are left out. */
function lengthOfTheNextStep() {
  if (!replayIsFast()) return oneStep;
  return calm ? 0 : oneStep / timesAsFast;
}

/** Everything but the pictures that he was sure of, and the pauses. */
function replayIsFast() {
  const { time, pause } = past.run;
  const isNear = ({ sure, time: warned }) => sure && time >= warned - 0.3 && time < warned + numbers.wait + 0.4;
  return pause <= 0 && !run.shots.some(isNear);
}

function replayOneStep() {
  const { turns, running } = past;
  const happened = playStep(past, played[pastSteps++]);
  if (replayIsFast()) return;
  if (happened === 'warning') soundsOfAWarning(past);
  if (landings.includes(happened)) soundsOfAShot(past);
  soundOfATurn(past, turns, running);
}

// ---- The show ----

/** From its beginning. If the piece after it is there already, the trees stand where that one begins. */
function showTitle() {
  if (show.part === 'piece') endPiece();
  changePart('title');
  show.far = pieceIsThere() ? piece.scene.far : 0;
}

function changePart(name) {
  show.part = name;
  show.seconds = 0;
  document.body.dataset.part = name;
}

function goOnWithTheShow(seconds) {
  const before = show.seconds;
  show.seconds += seconds * (show.part === 'piece' ? pace() : 1);
  preparePiece();

  // As long as the player's window is there, it says what comes next.
  if (forLine && silent < 3) return;
  show.closes = pieceIsThere();
  if (show.part === 'joke' && before < flashAt && show.seconds >= flashAt) newNightAtTheFlash();
  if (partIsOver()) nextPart();
}

/** The title waits for the piece. With less motion there is only the title. */
function partIsOver() {
  const { part, seconds } = show;
  if (part === 'title') return seconds >= titleLength && !calm && pieceIsThere();
  if (part === 'joke') return seconds >= jokeLength;
  const { from, to } = pieces[show.piece];
  return seconds >= (to - from) * oneStep;
}

function nextPart() {
  const { part } = show;
  if (part === 'piece') {
    show.far = piece.scene.far;
    endPiece();
  }
  changePart({ title: 'piece', piece: 'joke', joke: 'title' }[part]);
  tellScreen();
}

function newNightAtTheFlash() {
  changeNight(nextNight());
  if (pieceIsThere()) show.far = piece.scene.far;
  tellScreen();
}

/** Once it has begun, the next one is next, even if nobody has seen all of it. */
function endPiece() {
  dropPiece();
  show.piece = (show.piece + 1) % pieces.length;
}

function dropPiece() {
  if (piece) drop(piece.scene.run);
  piece = null;
}

/** Up to its beginning while another part is on, and then up to where it has to be by now. */
function preparePiece() {
  if (!numbers || calm) return;
  piece ??= { scene: newScene(newRun(0)), steps: 0 };
  for (let n = 0; n < stepsPerPicture && !pieceIsThere(); n++) {
    piece.steps++;
    playStep(piece.scene, pieces[show.piece].keys.findLast(([step]) => step <= piece.steps)[1]);
  }
}

function pieceIsThere() {
  return piece?.steps >= stepOfThePiece();
}

function stepOfThePiece() {
  const { from, to } = pieces[show.piece];
  return show.part === 'piece' ? Math.min(from + Math.floor(show.seconds / oneStep), to) : from;
}

// ---- One picture ----

function picture(now) {
  // First, so that an error in this picture doesn't stop the next one.
  requestAnimationFrame(picture);
  const gap = (now - (last ?? now)) / 1000;
  const seconds = Math.min(gap, longestGap);
  last = now;
  shown += seconds;
  if (forLine) keepUp(gap, seconds);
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
  if (screen === 'show') goOnWithTheShow(seconds);
  if (screen === 'card') playTheCard();
  if (screen === 'replay') goOnWithTheReplay(seconds);
  if (['show', 'card', 'replay'].includes(screen)) return;
  if (alone >= 15) backToTheShow();
  else playOn(seconds);
}

/** The line's window. The steps of a run come with the messages, and here it only notices when there are none. */
function keepUp(gap, seconds) {
  countPicture(gap * 1000);

  // However long this window was hidden: if messages came in that time, the player's is still there.
  const told = silent === null;
  silent = told ? 0 : silent + gap;
  if (silent >= 3 && screen !== 'show') backToTheShow();

  // What it was told is from just now, so the time before that is in it already.
  else if (screen === 'show') goOnWithTheShow(told ? 0 : seconds);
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
  if (screen === 'show') drawShow();
  else if (screen === 'card') drawTheCard();
  else if (screen === 'replay') drawRun(past, 'line', { pace: pace(), calm, replay: { fast: replayIsFast(), touch } });
  else if (screen === 'look back') drawRun(past, 'line', { pace: pace(), calm, lookBack: true });
  else drawRun(scene, side, { pace: pace(), calm });
}

function drawTheCard() {
  const { pegs, far } = scene;
  drawCard(card, picturesOf(run.shots), shown, side, { pegs, far, calm });
  moveButtons();
}

function drawShow() {
  const { part, seconds, far, closes } = show;
  if (part === 'joke') drawHoldStill(seconds, side, { far, touch });
  else if (part === 'title') drawTitle(seconds, side, { far, closes, calm, touch });
  else if (pieceIsThere()) drawRun(piece.scene, 'line', { pace: pace(), calm, show: { side, touch } });

  // The line's window has come in the middle of a piece and isn't that far yet.
  else drawTitle(titleLength + seconds, side, { far });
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
    changeScreen('look back');
    soundsOfAWarning(past);
  } else if (landings.includes(happened)) soundsOfAShot(scene);
  soundOfATurn(scene, turns, running);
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
  changeScreen('run');
  soundsOfAShot(scene);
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
  tell({ run: { startsAt: countStart, night, slow, calm, keys: played.slice(0, told) } });
}

function tellKeys() {
  const keys = played.slice(told);

  // Before the message, because its answer may ask for all of them.
  told = played.length;
  if (keys.length) tell({ keys });
}

/** During the replay this only says that the player's window is there. The line keeps its card. */
function tellScreen() {
  if (forLine) return;
  if (['show', 'card', 'replay'].includes(screen)) tell({ screen: { name: screen, night, slow, calm, show } });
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
  setCalm(begun.calm);
  startRun(begun.startsAt);
  playKeys(begun.keys);
}

function followToTheShow(other) {
  if (screen !== 'show') backToTheShow();
  changeNight(other.night);
  setSlow(other.slow);
  setCalm(other.calm);
  const another = other.show.piece !== show.piece;
  Object.assign(show, other.show);
  document.body.dataset.part = show.part;

  // It can't go back. If the player's window has lost a moment, it waits.
  if (another || piece?.steps > stepOfThePiece() + 1 / oneStep) dropPiece();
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

function soundsOfAShot({ landed: { kind, pause, shot } }) {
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

/** Right when the dust goes up. The last two are from before this step. */
function soundOfATurn({ turns, running }, turnsBefore, ranBefore) {
  if (turns !== turnsBefore) play(ranBefore && !running ? 'rustle' : 'scuff');
}
