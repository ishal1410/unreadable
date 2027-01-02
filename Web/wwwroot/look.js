// Everything that is drawn: the forest, the camera on three legs, Bigfoot, the photos and the letters of tape. And
// everything that is heard. All of it is code, there is no picture file and no sound file. The whole comes first and
// its parts after it, down to the pen and the curves. The sounds are at the end.
//
// Lengths are in units of the stage, 1600 wide and 900 high with y down. Times are in seconds, angles in radians.
// "You" are Bigfoot, "he" is the camera, and "the line" are the people who wait and see what he expects.
import { numbers, oneStep } from './rules.js';

const wide = 1600;
const high = 900;
const horizon = 718;

/** Your feet stand a little in front of the horizon. */
const ground = 740;

/** One unit of a run is this much of the stage. */
const runScale = 0.92;

/** Longer than anything here lasts. It stands for what has never happened and for what won't happen soon. */
const longTime = 9;

const lensAt = { x: 800, y: 196 };
const lampAt = { x: 532, y: 100 };

/** Where each leg leaves his body, and where its foot stands at rest: left, right, middle. */
const legs = [
  { hip: 740, x: 604, y: 724 },
  { hip: 860, x: 996, y: 724 },
  { hip: 800, x: 800, y: 690 },
];

const ink = '#17131A';
const white = '#FFFFFF';
const black = '#000000';
const shade = '#E3E0E8';
const red = '#FF1F1F';
const orange = '#FF6A00';

/** During the test shots, while he learns, and in the last ten seconds. */
const skies = ['#12A383', '#EF5599', '#FF5A2B'];

/** A photo is this much higher than it is wide. */
const photoShape = 1.34;

/** As wide as what counts, so that whoever stands in it is hit. */
const lifeWidth = () => 2 * numbers.half * runScale;
const heldWidth = 472;
const hungWidth = 84;

/** For so many seconds the title stays, and HOLD STILL. That one has his flash in it, and there the night changes. */
export const titleLength = 6;
export const jokeLength = 3.9;
export const flashAt = 1.8;

/** From here on the card answers. After `cardAtRest` nothing on it moves any more but he himself. */
export const cardAnswers = 1.4;
export const cardAtRest = 9;

/** A photo needs this long from his hands to its peg. */
const flightTime = 0.2;

/** One row for each night. Nothing else may ask which night it is. */
const nights = {
  cloud9: {
    place: 'the stands',
    colours: ['#00AEEF', '#FFFFFF'],
    grey: '#8E8D8A',
    tree: fan,
    hold: foamHand,
    wear: shirt,
    years: ['2013', '2018', '2020', '2022', '2023'],
    flies: { w: 22, h: 30, radius: 3 },
    jump: 20,
  },
  jetbrains: {
    place: 'the code',
    colours: ['#FCF84A', '#FFFFFF'],
    grey: '#F2F1ED',
    tree: linesOfCode,
    aroundATree: braces,
    hold: brace,
    wear: badge,
    years: ['1970', '1970', '1970', '1970', '1970'],
    thisYear: '1970',
    flies: { w: 44, h: 13, radius: 6 },
    jump: 0,
  },
  home: {
    place: 'the woods',
    colours: ['#19C79C', '#19C79C'],
    grey: '#6E6D6B',
    tree: pine,
    hold: twig,
    years: ['1958', '1967', '1994', '2011', '2019'],
    flies: { w: 30, h: 30, radius: [2, 26, 2, 26] },
    jump: 0,
  },
};

/** The names of all nights, in the order in which they follow each other. */
export const nightNames = Object.keys(nights);

/** Where one of them is, in words for the button. */
export function placeOf(name) {
  return nights[name].place;
}

// ---- The stage ----

let canvas, pen, night;

/** Real pixels for one unit of the stage. */
let unit;

/** Pieces that are drawn once and then copied, by what is on them. */
const copies = new Map();

/** From now on everything is drawn on this canvas. */
export function stage(given) {
  canvas = given;
  pen = canvas.getContext('2d');

  // After a crash of the graphics driver the browser gives back every canvas empty, the kept ones too.
  canvas.addEventListener('contextrestored', () => copies.clear());
}

/** One of `nightNames`. It can change at any time, also in the middle of a run. */
export function setNight(name) {
  if (night === nights[name]) return;
  night = nights[name];
  copies.clear();
}

function startPicture() {
  fitCanvas();
  pen.setTransform(unit, 0, 0, unit, 0, 0);
  pen.lineJoin = 'round';
  keys = [];
}

/** The page may have another size than at the last picture. */
function fitCanvas() {
  const pixels = canvas.clientWidth * Math.min(devicePixelRatio, 2);
  const width = Math.round(Math.min(Math.max(pixels, 480), 1920));
  if (canvas.width !== width) {
    canvas.width = width;
    canvas.height = Math.round(width * high / wide);
  }
  if (unit !== width / wide) {
    unit = width / wide;
    copies.clear();
  }
}

/** Draws a piece only once, because a fresh forest costs 8 to 39 ms. */
function kept(name, w, h, draw) {
  if (copies.has(name)) return copies.get(name);
  const copy = document.createElement('canvas');
  copy.width = Math.ceil(w * unit);
  copy.height = Math.ceil(h * unit);
  const before = pen;
  try {
    pen = copy.getContext('2d');
    pen.scale(unit, unit);
    pen.lineJoin = 'round';
    draw();
  } finally {
    // If the browser can't make a copy just now, only this picture is lost and not every one after it.
    pen = before;
  }
  copies.set(name, copy);
  return copy;
}

// ---- The scene: what moves at every step ----

const signs = {
  // The digit stands beside it. Without the digit it is another sign, so that one opens anew.
  count: ['Test shots.', 'Get out of the picture!'],
  tests: ['Test shots.', 'Get out of the picture!'],
  aim: ["Good shooters aim where you'll be.", 'So does he.'],
  pays: ['The less he expects it, the more it pays.'],
  end: ['Last ten seconds.'],
  alone: ['Still there?'],
};

const pegPlaces = [62, 160, 258, 356, 454, 1090, 1188, 1286, 1384, 1482];

/** What the eye needs on top of the run's numbers. */
export function newScene(run) {
  const far = farOf(run.x);
  const counts = run.time < 0;
  return {
    run,

    // The count: when it has begun, and its digit. 0 is none.
    start: run.time,
    digit: digitAt(run.time, run.time),

    // For so many seconds nobody has been there. Whoever reads the keys sets it.
    alone: 0,

    // This clock never stands still, not even in a pause of the run.
    clock: 0,
    time: run.time,

    // The place of the run in the middle of the picture, and how far the picture has moved for it.
    view: run.x,
    far,
    speed: 0,
    feet: legs.map(({ x }) => ({ place: x + far, height: 0, share: 1 })),
    lean: { at: 0, speed: 0 },
    arm: { at: 0, speed: 0 },

    running: false,
    dir: run.dir,
    stride: 0,
    turns: [{ x: run.x, at: -longTime }],

    points: run.points,
    pointsAt: -longTime,

    // A count begins in the pink of the title, and the green comes out of his lamp.
    sky: { colour: 0, before: counts ? 1 : 0, since: counts ? 0 : -longTime },
    sign: { lines: null, came: -longTime, gone: -longTime },

    // The shot that has landed, until the next warning. Then what he remembers of the ones before.
    landed: null,
    pictures: 0,
    reads: 0,
    named: null,
    pegs: oldPegs(),
  };
}

/** 3, 2 and 1 for a third of the count each, then 0. */
function digitAt(time, start) {
  return time < 0 ? Math.ceil(time / start * 3) : 0;
}

function oldPegs() {
  return pegPlaces.map((x, i) => ({ x, picture: oldPhoto(i), arrives: -longTime, before: null }));
}

/**
 * The first five pegs hold pictures of other years. He never got a sharp one. The year depends on the night, and that
 * can change after the scene was made. So the picture only knows that it's number `old`.
 */
function oldPhoto(i) {
  const smear = [1, 2, 3, 1, 2][i];
  return smear ? { smear, dir: i % 2 ? -1 : 1, old: i } : null;
}

/** Moves the scene one step. Called once after each step of the run, with what that gave back. */
export function moveScene(scene, happened) {
  scene.clock += oneStep;

  // Counted up and not worked out from the clock, because 36 steps would then be a hair less than 0.3 s.
  if (scene.landed) scene.landed.age += oneStep;
  scene.digit = digitAt(scene.run.time, scene.start);
  if (scene.run.time !== scene.time) follow(scene);
  walk(scene);
  countUp(scene);

  // Before the sky, so a new colour comes out of his lamp first and the sign one step later.
  changeSign(scene);
  changeSky(scene);
  if (happened === 'warning') {
    scene.landed = null;
    scene.arm.speed += 5;
  }
  if (['in', 'out', 'none'].includes(happened)) land(scene);
}

function farOf(view) {
  return (view - 800) * runScale;
}

/** The eye follows you, and your legs go on. */
function follow(scene) {
  const { run, turns, clock } = scene;
  const running = run.key !== 0;
  if (scene.running && !running || run.dir !== scene.dir) {
    scene.turns = [...turns, { x: run.x, at: clock }].slice(-3);
  }
  Object.assign(scene, {
    time: run.time,
    view: Math.min(Math.max(scene.view, run.x - 200), run.x + 200),
    stride: scene.stride + Math.abs(run.speed) * oneStep * 0.0255,
    running,
    dir: run.dir,
  });
}

/** He walks along, because the picture moves and his feet stand on the ground. */
function walk(scene) {
  const { feet, lean, arm, landed } = scene;
  const far = farOf(scene.view);
  const speed = (far - scene.far) / oneStep;
  scene.far = far;
  scene.speed += 0.12 * (speed - scene.speed);

  // One foot at a time, or he would fall over.
  const foot = feet.find(({ share }) => share < 1) ?? liftFoot(feet, far, speed);
  if (foot) moveFoot(foot, legs[feet.indexOf(foot)].x + far, scene.speed);

  const shrugs = landed?.kind === 'none' && landed.age < 0.3;
  spring(lean, scene.speed / (numbers.speed * runScale) * 0.055, 170, 10);
  spring(arm, (shrugs ? -0.6 : 0) - lean.at * 1.5, 420, 15);
}

/** The foot that is furthest from where it belongs, if that is far enough. */
function liftFoot(feet, far, speed) {
  const behind = feet.map(({ place }, i) => {
    const missing = legs[i].x + far - place;
    return speed ? missing * Math.sign(speed) : Math.abs(missing);
  });
  const most = Math.max(...behind);
  if (most <= (speed ? 40 : 4)) return null;
  const foot = feet[behind.indexOf(most)];
  return Object.assign(foot, { from: foot.place, share: 0 });
}

function moveFoot(foot, home, speed) {
  // Ahead of where it belongs, because the picture goes on while the foot is in the air.
  const goal = home + speed * (0.16 + 0.17 * (1 - foot.share));
  foot.share = Math.min(1, foot.share + oneStep / 0.17);
  foot.place = between(foot.from, goal, glide(foot.share, 0, 1));
  foot.height = swell(foot.share, 1) * Math.min(34, 0.4 * Math.abs(goal - foot.from));
}

function spring(thing, goal, pull, brake) {
  thing.speed += ((goal - thing.at) * pull - thing.speed * brake) * oneStep;
  thing.at += thing.speed * oneStep;
}

function countUp(scene) {
  scene.points = between(scene.points, scene.run.points, 0.07);
  if (scene.run.points - scene.points < 6) scene.points = scene.run.points;
}

function changeSign(scene) {
  const { sign, clock } = scene;
  const lines = wantedSign(scene);
  if (lines && lines !== sign.lines) scene.sign = { lines, came: clock, gone: Infinity };
  if (!lines && sign.gone > clock) sign.gone = clock;
}

function wantedSign({ run: { shots }, digit, sky, clock, alone }) {
  if (digit) return signs.count;
  if (!shots.length) return signs.tests;
  if (alone > 10) return signs.alone;
  const afterTests = shots.length - numbers.tests;
  if (sky.colour === 1 && [0, 1].includes(afterTests)) return signs.aim;
  if (sky.colour === 1 && [5, 6].includes(afterTests)) return signs.pays;
  if (sky.colour === 2 && clock - sky.since < 1.6) return signs.end;
  return null;
}

function changeSky(scene) {
  const { run: { shots, shot, next }, sky, clock } = scene;
  const lands = (shot?.time ?? next) + numbers.wait;
  const afterTests = lands > numbers.length - 10 ? 2 : 1;
  const colour = shots.length < numbers.tests ? 0 : afterTests;
  if (colour !== sky.colour) scene.sky = { colour, before: sky.colour, since: clock };
}

// ---- The scene: a shot lands ----

function land(scene) {
  const { run, arm, clock } = scene;
  const shot = run.shots.at(-1);
  const kind = kindOf(shot);

  // His words need room, so they stand on the side of you where his picture isn't: -1 or 1.
  const room = shot.sure ? Math.sign(run.x - shot.aim) || 1 : -run.dir;
  scene.landed = { shot, kind, age: 0, pause: run.pause, room };
  if (shot.points) scene.pointsAt = clock;
  if (kind === 'none') return;
  arm.speed -= 11;
  takePicture(scene);
  if (kind === 'read') rememberRead(scene);
}

/** 'none' if he took no picture. A READ is a sharp one of you after the test shots, and 'unread' one without you. */
function kindOf({ fired, test, hit }) {
  if (!fired) return 'none';
  if (test) return 'test';
  return hit ? 'read' : 'unread';
}

/** It gets its words in his hands, and it goes to the next peg in turn without them. */
function takePicture(scene) {
  const { run, clock, landed, pegs } = scene;
  const { kind, shot } = landed;

  // A test shot shows you as you are just now, or only trees.
  const you = { pose: scene.running ? 'running' : 'standing', dir: run.dir, face: 'caught' };
  const ofTest = shot.hit ? you : {};
  const picture = kind === 'test' ? ofTest : pictureOf(shot, scene.reads);
  const peg = pegs[scene.pictures++ % pegs.length];
  Object.assign(landed, {
    picture: { ...picture, words: { test: 'TEST SHOT', unread: 'UNREAD' }[kind] },
    leaves: run.pause + (kind === 'read' ? 0 : 0.2),
    peg,
  });
  Object.assign(peg, { before: peg.picture, picture, arrives: clock + landed.leaves + flightTime });
}

/**
 * What is on a picture after the test shots: you as he has you in mind, or a blur if you got away. `nth` is how many
 * sharp ones he had before. A test shot has no guess, so it isn't for this.
 */
export function pictureOf(shot, nth) {
  // Only a shot that missed you pays, so the points tell. An open warning has none yet.
  if (shot.points) {
    const smear = 1 + Math.floor((shot.points - 100) / 45);
    return { smear: Math.min(Math.max(smear, 1), 4), dir: shot.end < shot.aim ? -1 : 1 };
  }
  return {
    pose: shot.guess === 'stop' ? 'standing' : 'running',
    dir: shot.guess === 'back' ? -shot.dir : shot.dir,
    face: ['caught', 'shut', 'caught', 'blinks', 'caught', 'grins'][nth % 6],
  };
}

/** All he took after the test shots, in order, as they lie on the card. */
export function picturesOf(shots) {
  const taken = shots.filter(({ test, fired }) => !test && fired);
  return taken.map((shot, i) => pictureOf(shot, taken.slice(0, i).filter(({ hit }) => hit).length));
}

/** "Again." is for a move that he has named at the last READ too. */
function rememberRead(scene) {
  const { did, guess } = scene.landed.shot;
  const named = did === guess ? guess : null;
  scene.landed.again = named !== null && named === scene.named;
  scene.named = named;
  scene.reads++;
}

// ---- One picture of a run ----

/**
 * One whole picture, from the back to the front. `side` is 'player' or 'line', and `pace` is how fast the game runs: 1,
 * or less with "Slower". `calm` is "Less motion". With `lookBack` the words say how long ago it was, and not how good
 * his guesses are. `show` is for a piece of a recorded run while nobody plays, seen from the line's side: in whose
 * window it is, and whether somebody plays with a finger. `replay` is for the player's own run, seen from there too:
 * whether it is `fast` just now, and the same about the finger.
 */
export function drawRun(scene, side, { pace = 1, calm = false, lookBack = false, show = null, replay = null } = {}) {
  startPicture();
  const now = momentOf(scene, side, pace, calm);

  // A shot without a picture lands while it is fast. What is left of it would come out of nowhere.
  if (replay && (replay.fast || now.kind === 'none')) Object.assign(now, onlyWatching(now));
  const { forLine, warning, mind, landed, kind, age, away, start } = now;
  const read = kind === 'read';
  forest(now);
  stringWithPhotos(now);
  if (read) darken(now);
  camera(howHeStands(now));
  if (mind?.sure) hisGuess(now);
  if (mind && !mind.sure) threeWindows(mind, thirdOf(now), 0, now);
  if (forLine && kind === 'none' && age < 0.16) threeWindows(landed.shot, null, age / 0.16, now);
  if (warning?.test) whiteCorners(now);
  if (warning) ringAtYourFeet(now);
  if (landed?.picture && !read && age < landed.leaves + flightTime) pictureHeTook(now);

  // During a READ you are in his picture and nowhere else.
  if (!read || age >= landed.pause) you(now);
  if (mind?.sure) wordOfHisGuess(now);
  if (landed?.shot.points) pointsAndThought(now);
  if (!forLine && (!read || away > 0)) hisSign(now);
  if (forLine && start < 0) hisSignForTheLine(now);
  if (show) lowerEdgeOfTheShow(now, show);
  else {
    pointsAtTheEdge(now);
    if (replay) words(replay.touch ? 'Tap: back' : 'Any key: back', 1520, 880, 38, white, 'right');
    else timeAtTheEdge(now);
  }
  if (lookBack) howLongAgo(now);
  else if (forLine) wordsForTheLine(now, show, replay);
  if (read && away < 1) pictureHeHoldsUp(now);
}

/** The scene, and what follows from it at this very moment for one side. */
function momentOf(scene, side, pace, calm) {
  const { run, landed, clock, pegs, sky, turns } = scene;
  const { wait, pause, length } = numbers;
  const forLine = side === 'line';
  const warning = run.shot;
  const warned = warning ? run.time - warning.time : longTime;
  const comes = !warning && run.pause <= 0 && run.next + wait <= length;
  const age = landed?.age ?? longTime;
  const kind = landed?.kind;

  // Later READs pause the run for a shorter time. Their own clock still runs over the first pause, only faster.
  const readAge = kind === 'read' ? age * pause / landed.pause : longTime;

  // How far it has flown to the string.
  const flies = kind === 'read' && age >= landed.pause;
  const flown = flies ? glide(age, landed.pause, landed.pause + flightTime) : 0;

  // With less motion a new colour, a turn and a photo that has just arrived are all long ago.
  const before = calm && { sky: { ...sky, since: -longTime }, turns: turns.map(turn => ({ ...turn, at: -longTime })) };
  return {
    ...scene,
    ...before,
    pace,
    calm,
    forLine,
    warning,

    // The warning once more, but only for the line. Whoever draws his guess asks this one and never the other.
    mind: forLine && warning && !warning.test ? warning : null,
    warned,
    left: 1 - warned / wait,
    soon: comes && !calm ? run.next - run.time : longTime,
    age,
    kind,
    readAge,

    up: calm ? Number(readAge >= 0.08) : overshoot(readAge, 0.09, 0.36, 1.2),
    away: calm ? Number(flies) : flown,
    blinks: clock % 3.7 < 0.12,
    newest: !calm && pegs.find(({ arrives }) => clock >= arrives && clock - arrives < 0.8),
    place: onStage(run.x, scene),
  };
}

/**
 * As if there were no warning, and no shot without a picture. Eight times as fast he would only fidget. What has begun
 * goes on.
 */
function onlyWatching({ kind, lean }) {
  return {
    warning: null,
    mind: null,
    warned: longTime,
    soon: longTime,
    blinks: false,

    // Where it comes to rest. Each warning gives it a push.
    arm: { at: -1.5 * lean.at },
    ...kind === 'none' && { landed: null, kind: undefined, age: longTime },
  };
}

/** Where a place of the run stands on the stage. */
function onStage(x, { view }) {
  return 800 + (x - view) * runScale;
}

function darken({ landed: { pause }, age, readAge }) {
  box(0, 0, wide, high);
  fill(ink, 0.3 * arrive(readAge, 0.03, 0.12) * (1 - glide(age, pause, pause + flightTime)));
}

// ---- The title ----
// It is there before C# is, so nothing here may ask for `numbers`.

/**
 * What you see until somebody presses a key. `seconds` is how long it has been there, `side` 'player' or 'line', and
 * `far` how far the trees have moved. It `closes` at its end if something comes after it. `calm` is "Less motion", and
 * `touch` is for somebody who plays with a finger.
 */
export function drawTitle(seconds, side, { far = 0, closes = false, calm = false, touch = false } = {}) {
  startPicture();
  const you = calm ? youInACalmTitle() : youOnTheTitle(seconds);
  const he = calm ? heInACalmTitle() : heOnTheTitle(seconds, you.pressed);
  const shut = closes ? glide(seconds, titleLength - 0.12, titleLength) : 0;
  pinkForest(seconds, far, calm);
  camera(he);
  boardOfTheTitle(calm ? 1 : overshoot(seconds, 0, 0.3, 0.9) * (1 - shut), he, () => {
    tape('UNREADABLE', 800 - widthOfTape('UNREADABLE', 104) / 2, 462, 104);
    words('He takes your picture before you get there.', 800, 646, 44, ink, 'center');
    words('Stay blurry for 45 seconds.', 800, 704, 44, ink, 'center');
  });
  youAndHowToPlay(you, side, touch);
}

function pinkForest(seconds, far, calm) {
  forest({ sky: { colour: 1, since: -longTime }, clock: seconds, far, calm });
  stringWithPhotos({ pegs: oldPegs(), clock: seconds });
}

function boardOfTheTitle(open, he, writeOnIt) {
  pullOpen({ w: 1100, h: 330, y: 408, hands: 560, open, rise: he.y }, writeOnIt);
}

function youAndHowToPlay(you, side, touch) {
  pen.save();
  pen.translate(you.x, 872);
  pen.scale(1.4 * you.dir, 1.4);
  bigfoot(you, yourColours());
  pen.restore();
  if (side === 'line') words("Who's next?", 800, 848, 60, white, 'center');
  else if (touch) words('Hold left or right to run. Let go to stop.', 800, 838, 40, white, 'center');
  else drawKeys('Press ◀ or ▶ to run. Let go to stop.', 800, 838, 40, you.pressed, 'center');
}

/** Left, a stop, and back to the right, over and over. */
function youOnTheTitle(seconds) {
  const round = 7;
  const turns = 2.6;
  const leaves = 4.4;
  const time = seconds % round;
  const walks = time < turns || time >= leaves;
  const dir = time < leaves ? -1 : 1;

  // How far you have come from the right edge, and how far you have walked, the way back and the rounds before too. By
  // the first one alone your legs would run backwards on the way back.
  const away = 90 * Math.min(time, turns, round - Math.max(time, leaves));
  const before = 2 * 90 * turns * Math.floor(seconds / round);
  const walked = before + (time < leaves ? away : 2 * 90 * turns - away);
  return {
    x: 1500 - away,
    dir,
    pressed: walks ? dir : 0,
    pose: walks ? 'running' : 'standing',
    stride: Math.PI / 2 + 0.032 * walked,
    up: overshoot(time - turns, 0, 0.16, 2),
    face: walks ? 'grins' : 'looks',
  };
}

function youInACalmTitle() {
  return { x: 1500, dir: 1, pressed: 0, pose: 'running', face: 'grins' };
}

function heInACalmTitle() {
  return { ...atRest(), y: -14, warns: true, left: 1, gaze: [0, 8] };
}

function heOnTheTitle(seconds, youWalk) {
  return {
    ...atRest(),
    y: -14 - 3 * Math.sin(2.1 * seconds),
    arm: 0.03 * Math.sin(2.1 * seconds + 1),
    warns: true,
    left: 1,
    gaze: youWalk ? [-8 * Math.sin(0.7 * seconds), 8] : [25, 15],
    lid: (seconds + 2) % 4.1 < 0.12 ? 1 : 0,
  };
}

// ---- HOLD STILL ----
// His joke between two nights: he turns to the people in front of him and takes their picture. It's blurry too.

/** `seconds` goes up to `jokeLength`, and the rest is as on the title. */
export function drawHoldStill(seconds, side, { far = 0, touch = false } = {}) {
  startPicture();
  const shot = seconds - flashAt;
  const he = heWithThePeople(seconds, shot);
  pinkForest(seconds, far);
  camera(he);
  boardOfTheTitle(overshoot(seconds, 0, 0.3, 0.9) * (1 - share(shot, 0, 0.06)), he, () => {
    tape('HOLD STILL', 800 - widthOfTape('HOLD STILL', 96) / 2, 525, 96);
  });
  pictureOfThePeople(seconds, shot, he);
  youAndHowToPlay(youOnTheTitle(seconds), side, touch);
}

function heWithThePeople(seconds, shot) {
  const waits = shot < 0;
  const { y, arm } = heOnTheTitle(seconds);
  return {
    ...atRest(),
    y: y - 22 * fade(shot, 0.24) + 9 * swell(shot - 0.02, 0.1),
    arm: arm - 0.3 * fade(shot, 0.3),
    warns: waits,
    left: 1 - seconds / flashAt,
    snap: fade(seconds, 0.28),
    charge: waits ? seconds / flashAt : 0,
    flash: !waits && shot < 0.13 ? 1.15 - shot / 0.16 : 0,
    pressed: !waits && shot < 0.16,
    gaze: [0, 8],
    pupil: waits ? between(27, 40, seconds / flashAt) : 30,
    lid: shot < 0.5 ? 0 : 0.18,
  };
}

function pictureOfThePeople(seconds, shot, he) {
  const up = overshoot(shot, 0.06, 0.34, 1.3) * (1 - glide(seconds, jokeLength - 0.14, jokeLength));
  if (up <= 0.02) return;
  const w = between(120, 356, up);
  const held = { left: 800 - w / 2, right: 800 + w / 2, y: 510, rise: he.y, reach: 1 };
  arms(held);
  pen.save();
  pen.translate(800, 500);
  pen.rotate(-0.03 * up);
  photo({ smear: 2, dir: 1, words: night.thisYear ?? `${new Date().getFullYear()}` }, heldWidth, w);
  pen.restore();
  gloves(held);
}

// ---- The card ----

/** In letters of tape. A card can earn a part of it or all of it. */
const wholeName = 'UNREADABLE';
const nameHeight = 104;
const nameLeft = 800 - widthOfTape(wholeName, nameHeight) / 2;

/** The words on the card begin here, and they have so much room. */
const cardLeft = 264;
const cardWidth = 1072;

/**
 * What you have earned. `card` is what the rules say about the run, and `pictures` are those of picturesOf(). `seconds`
 * is how long the card has been there, and `side` 'player' or 'line'. `pegs` and `far` are the scene's, where the run
 * has ended, and `calm` is "Less motion".
 */
export function drawCard(card, pictures, seconds, side, { pegs, far, calm }) {
  startPicture();
  const now = { clock: calm ? cardAtRest : seconds, far, calm };
  const { clock } = now;
  const letters = lettersOf(card);
  const end = endOfTheName(card, letters);
  const he = heOnTheCard(clock, card, letters, end);
  forest({ ...now, sky: { colour: 2, since: -longTime } });
  stringWithPhotos({ ...now, pegs: [] });
  if (clock < 0.5) pegs.forEach((peg, i) => photoFallsOff(peg, i, now));
  camera(he);
  if (card.word === wholeName) whatFlies(clock - end, { x: 800, y: 300, pieces: 34, speed: 1500, length: 1.3 });
  pullOpen({ w: 1160, h: 616, y: 232, open: overshoot(clock, 0, 0.3, 0.8), rise: he.y }, () => {
    nameOnTheCard(clock, letters);
    if (card.word !== wholeName) whatIsMissing(clock, card, end);
    pointsAndSentences(clock, card);
    pictures.forEach((picture, i) => pictureOnTheCard(picture, i, pictures.length, clock));
    if (side === 'line') whoIsNext(clock);
  });
}

/** When each letter of the name is taped on. One that you haven't earned never is. */
function lettersOf({ word, points }) {
  const un = word === 'READ' ? Infinity : whenPointsPass(numbers.unread / points);
  const able = word === wholeName ? whenPointsPass(numbers.unreadable / points) : Infinity;
  return [...wholeName].map((_, i) => {
    if (i < 2) return un + 0.05 * i;
    return i < 6 ? 0.28 + 0.05 * (i - 2) : able + 0.05 * (i - 6);
  });
}

/** The points run up by arrive(), so this is where that one reaches the same part of them. */
function whenPointsPass(part) {
  return 0.5 + 0.8 * (1 - Math.cbrt(1 - part));
}

/** From here on he has nothing more to add, and looks at you. */
function endOfTheName({ word }, letters) {
  return word === wholeName ? letters.at(-1) + 0.12 : 1.4;
}

/** What is heard while the card comes, in order: when, which sound, and what it is given. */
export function soundsOfTheCard(card) {
  const letters = lettersOf(card);
  const earned = letters.filter(time => time < Infinity);
  const ticks = Array.from({ length: card.points ? 14 : 0 }, (_, k) => [whenPointsPass(k / 14), 'tick', k / 14]);
  const sounds = [...earned.map(time => [time, 'strip']), ...ticks, [letters[2], 'rung', 0]];
  if (card.word !== 'READ') sounds.push([letters[0], 'rung', 1]);
  if (card.word === wholeName) sounds.push([letters.at(-1) + 0.1, 'win']);
  return sounds.sort(([one], [other]) => one - other);
}

/** How far the two buttons under the sentences have come up, from 0 to 1. At 0 they aren't there at all. */
export function buttonsOfTheCard(seconds, calm) {
  return calm ? Number(seconds >= 1.3) : arrive(seconds, 1.3, 1.5);
}

function heOnTheCard(seconds, { word }, letters, end) {
  const reads = seconds < end;
  const all = word === wholeName;
  const pushed = letters.reduce((sum, time) => sum + fade(seconds - time, 0.1), 0);
  return {
    ...atRest(),
    y: -62 + 2 * Math.sin(2.1 * seconds) + 7 * pushed,
    arm: all ? -0.55 * arrive(seconds, end, end + 0.3) : 0,
    gaze: [0, reads ? 21 : 10],
    pupil: all && !reads ? 20 : 27,
    lid: reads ? between(1, 0.1, arrive(seconds, 0.1, 0.2)) : lidAfterTheName(seconds, word, end),
    tilt: word === 'UNREAD' && !reads ? 0.2 : 0,
  };
}

/** If you got all of the name he needs a moment before he can look again. */
function lidAfterTheName(seconds, word, end) {
  if (word === wholeName) return seconds < end + 1.1 ? 1 : 0.5;
  if (seconds % 3.7 < 0.12) return 1;
  return word === 'READ' ? 0.2 : 0.36;
}

/** They belong to the card now. */
function photoFallsOff(peg, i, now) {
  if (!peg.picture) return;
  const [x, y] = onPeg(peg, now);
  pen.save();
  pen.translate(x, y + 1700 * now.clock ** 2);
  pen.rotate((i % 2 ? 2 : -2) * now.clock);
  photo(peg.picture, hungWidth, hungWidth);
  pen.restore();
}

/** All of it lies there in pale letters, and what you have earned is taped onto that. */
function nameOnTheCard(seconds, letters) {
  tape(wholeName, nameLeft, 270, nameHeight, undefined, '#E4E3E6');
  tape(wholeName, nameLeft, 270, nameHeight, i => slapped(seconds - letters[i], 1.8, 0.08));
}

/** On a tag, over the letters that you haven't earned. */
function whatIsMissing(seconds, { word, points }, end) {
  const grown = overshoot(seconds, end, end + 0.2, 2.6);
  if (!grown) return;
  const read = word === 'READ';
  const missing = (read ? numbers.unread : numbers.unreadable) - points;
  const text = `${withComma(missing)} pts short`;
  const size = read ? fitting(text, 30, 224) : 38;
  const w = widthOf(text, size) + 40;

  // So many widths of a strip from the left edge of the name: where it should be, and where it has to end.
  const [middle, edge] = read ? [4.875, 10.1] : [45.125, 56.1];
  const strip = nameHeight / 6;
  pen.save();
  pen.translate(nameLeft + Math.min(middle * strip, edge * strip - w / 2), 322);
  pen.rotate(-0.05);
  pen.scale(grown, grown);
  box(-w / 2, -0.84 * size, w, 1.64 * size, 10);
  fill(ink);
  words(text, 0, 0.34 * size, size, white, 'center');
  pen.restore();
}

function pointsAndSentences(seconds, { points, lines: [pictures, habit, nextTime] }) {
  words(withComma(Math.round(points * arrive(seconds, 0.5, 1.3))), 1336, 466, 68, ink, 'right');
  const besideThePoints = 1040 - widthOf(withComma(points), 68);
  slideIn(pictures, 454, fitting(pictures, 38, besideThePoints), seconds - 0.3);
  slideIn(habit, 648, fitting(habit, 42, cardWidth), seconds - 0.95);
  slideIn(nextTime, 692, fitting(nextTime, 34, cardWidth), seconds - 1.05);
}

function slideIn(text, y, size, since) {
  const there = arrive(since, 0, 0.18);
  if (!there) return;
  pen.save();
  pen.globalAlpha = there;
  words(text, cardLeft - 26 * (1 - there), y, size, ink);
  pen.restore();
}

/** Number `i` of `count`. All of them fit: with many they get smaller, and with even more there are two rows. */
function pictureOnTheCard(picture, i, count, seconds) {
  const comes = 0.4 + i * Math.min(0.03, 0.5 / count);
  const size = overshoot(seconds, comes, comes + 0.16, 2);
  if (!size) return;
  const twoRows = count > 19;
  const inARow = twoRows ? Math.ceil(count / 2) : count;
  const row = Math.floor(i / inARow);
  const w = twoRows ? 50 : Math.min(hungWidth, cardWidth / count - 6);
  const toTheNext = Math.min((cardWidth - w) / (inARow - 1), twoRows ? 110 : 150);
  pen.save();
  pen.translate(cardLeft + w / 2 + i % inARow * toTheNext, twoRows ? 504 + 72 * row : 535);
  pen.rotate(0.3 * (1 - size));
  photo(picture, hungWidth, w * size);
  pen.restore();
}

/** Where the player has the two buttons. */
function whoIsNext(seconds) {
  const grown = overshoot(seconds, 1.4, 1.6, 2);
  if (!grown) return;
  pen.save();
  growAround(cardLeft, 800, grown);
  words("Who's next?", cardLeft, 800, 88, ink);
  pen.restore();
}

// ---- How he carries himself ----

/** He stands still and has nothing to do. */
function atRest() {
  const feet = legs.map(({ x, y }) => [x, y]);
  return { feet, x: 0, y: 0, lean: 0, arm: 0, snap: 0, charge: 0, pupil: 27, tilt: 0 };
}

/** Everything the camera is drawn from. At rest all of it is 0, but for the size of his pupil. */
function howHeStands(now) {
  const he = howHeMoves(now);
  if (!now.calm) return he;

  // He glides. What he counts and where he looks stays.
  const { charge, pupil, tilt } = he;
  return { ...he, ...atRest(), y: rise(now), charge, pupil, tilt, flash: 0, smokes: false };
}

function howHeMoves(now) {
  const { feet, far, lean, arm, warning, warned, left, kind, age } = now;
  const gaveUp = kind === 'none';
  const took = kind && !gaveUp;
  const shake = gaveUp && age < 0.36 ? Math.sin(48 * age) * (1 - age / 0.36) : 0;
  const highest = Math.max(...feet.map(({ height }) => height));
  return {
    feet: feet.map(({ place, height }, i) => [place - far, legs[i].y - height]),
    x: 10 * shake,
    y: rise(now) - 6 * highest / 34,
    lean: lean.at + 0.045 * shake,
    arm: arm.at,
    warns: Boolean(warning),
    left,
    snap: fade(warned, 0.28),
    charge: warning ? warned / numbers.wait : gaveUp ? 0.8 * (1 - share(age, 0, 0.1)) : 0,
    flash: took && age < 0.12 ? 1.15 - age / 0.16 : 0,
    smokes: gaveUp && age < 0.4,
    age,
    pressed: took && age < 0.16,
    gaze: gaze(now),
    pupil: pupil(now),
    lid: lid(now),
    tilt: { unread: 0.22, none: -0.2 }[kind] ?? 0,
  };
}

/** How far his body is down, or up if it's under 0. His hands go along with it, and with the steps they don't. */
function rise(now) {
  const held = now.kind === 'read' ? -44 * now.up * (1 - now.away) : 0;
  return now.calm ? held : held + nod(now);
}

function nod({ warning, warned, kind, age, readAge, landed, soon }) {
  const { wait } = numbers;

  // He counts with his whole body: one, two, and the shot is three.
  if (warning) return 11 * fade(warned, 0.2) + 7 * swell(warned - wait / 2, 0.16) - 7 * warned / wait;
  if (kind === 'read') {
    const slap = landed.again && readAge > 0.6 ? 0.6 : 0.33;
    return 9 * swell(readAge - 0.06, 0.08) + 6 * fade(readAge - slap, 0.16);
  }
  if (kind === 'none') return 22 * swell(age, 0.38);
  if (age < 0.24) return -18 * fade(age, 0.24);
  return soon < 0.14 ? -8 * (1 - soon / 0.14) : 0;
}

function pupil({ calm, warning, warned, kind, age }) {
  if (warning && calm) return 20;
  if (warning) return between(27, 17, overshoot(warned, 0, 0.14, 2));
  if (kind !== 'none' && age < 0.3) return between(35, 27, arrive(age, 0.05, 0.3));
  return 27;
}

/** His eyelid: 0 is open, 1 is shut. */
function lid({ run, blinks, warning, warned, kind, age, readAge, landed, away }) {
  const end = numbers.length - 0.8;
  if (run.time > end) return share(run.time, end, end + 0.6);
  if (warning) return 0.14 * fade(warned, 0.1);
  if (kind === 'read') {
    if (readAge < 0.33 || away > 0) return 0;
    return landed.again && readAge > 0.6 ? 0.3 : 0.18;
  }
  if (kind === 'none') return between(1, 0.42, arrive(age, 0.2, 0.28));
  if (kind === 'unread') return 0.36 * arrive(age, 0.13, 0.24);
  return blinks ? 1 : 0.14;
}

/** How far his eye has moved from the middle of the lens: down at his picture, or to a place on the stage. */
function gaze(now) {
  if (now.kind === 'read') return [0, between(14, 24, share(now.up, 0, 1))];
  const angle = Math.atan2(whereHeLooks(now) - 800, 430);
  return [27 * Math.sin(angle), 4 + 12 * Math.cos(angle)];
}

function whereHeLooks(now) {
  const { calm, mind, warned, kind, age, landed, place } = now;
  if (calm && mind && !mind.sure) return onStage(mind.middle.stop, now);
  if (mind?.sure) return between(place, onStage(mind.aim, now), arrive(warned, 0, 0.09));
  if (mind) {
    // Here? Or there? Or there?
    const stops = [place, ...byChance(mind).map(where => onStage(mind.middle[where], now))];
    const third = thirdOf(now);
    return between(stops[third], stops[third + 1], arrive(warned - third * numbers.wait / 3, 0, 0.08));
  }

  // First at his picture, then at you.
  if (kind === 'unread') return between(onStage(landed.shot.aim, now), place, glide(age, 0.13, 0.21));
  return place;
}

/** While he can't decide he looks at each of the three places for a third of the wait: 0, 1 or 2. */
function thirdOf({ warned }) {
  return Math.min(Math.floor(warned / (numbers.wait / 3)), 2);
}

/** The three places, the likeliest first. */
function byChance({ chance }) {
  return ['on', 'stop', 'back'].sort((one, other) => chance[other] - chance[one]);
}

// ---- What he expects, and what he counts ----

/** His guess in words. The first is for you standing at the warning, the last for you running. */
const moves = {
  on: { photo: ['RUNS', 'RUNS ON'], did: ['You ran.', 'You ran on.'], bet: ["you'd run.", "you'd run on."] },
  stop: { photo: ['STAYS', 'STOPS'], did: ['You stayed.', 'You stopped.'], bet: ["you'd stay.", "you'd stop."] },
  back: { photo: ['TURNS BACK'], did: ['You turned.'], bet: ["you'd turn back."] },
};

function inWords({ guess, moving }, kind) {
  return moves[guess][kind].at(moving ? -1 : 0);
}

/** He is sure: the picture he has in mind already stands where he will shoot. */
function hisGuess(now) {
  const w = lifeWidth();
  pen.save();
  standUpAtHisAim(now);
  pen.translate(0, -w * photoShape / 2);
  photo(pictureInMind(now), w, w);
  pen.restore();
}

/** Its lower edge once more, or nobody could read the word when you step into the frame. */
function wordOfHisGuess(now) {
  const w = lifeWidth();
  const copy = photoCopy(pictureInMind(now), w);
  const h = 0.215 * w;
  const cut = copy.height * h / (w * photoShape);
  pen.save();
  standUpAtHisAim(now);
  pen.drawImage(copy, 0, copy.height - cut, copy.width, cut, -w / 2, -h, w, h);
  pen.restore();
}

function pictureInMind({ mind, reads }) {
  return { ...pictureOf(mind, reads), words: inWords(mind, 'photo') };
}

function standUpAtHisAim(now) {
  const { calm, mind, warned } = now;
  const size = 1 + 0.05 * swell(warned - numbers.wait / 2, 0.16);
  pen.translate(onStage(mind.aim, now), 736);
  if (!calm) pen.scale(size, size * overshoot(warned, 0, 0.17, 2));
}

/** He can't decide: an empty window at each place. When he gives up they drop, from 0 to 1. */
function threeWindows(shot, lookedAt, dropped, now) {
  const { calm, clock } = now;
  byChance(shot).forEach((where, i) => {
    const looked = i === lookedAt && !calm;
    const trembles = calm ? 0 : Math.sin(34 * clock + 2 * i) * (looked ? 5 : 2);
    const x = onStage(shot.middle[where], now) + trembles;
    const bottom = 768 + 60 * dropped ** 2;
    if (looked) emptyWindow(x, bottom, 206, 276, 1.5);
    else emptyWindow(x, bottom, 184, 256, (calm ? 1 : 0.8) * (1 - dropped));
  });
}

function emptyWindow(x, bottom, w, h, strength) {
  box(x - w / 2, bottom - h, w, h);
  pen.save();
  for (const [width, opacity] of [[34, 0.12], [22, 0.2], [10, 0.4]]) {
    pen.globalAlpha = opacity * strength;
    stroke(width, white);
  }
  pen.restore();
}

/** Where a test shot will land. There is no guess in it, so you may see it too. */
function whiteCorners(now) {
  const { calm, warning, warned } = now;
  const outside = calm ? 0 : 40 * (1 - overshoot(warned, 0, 0.18, 2));
  const half = lifeWidth() / 2 - 6 + outside;
  const x = onStage(warning.aim, now);
  const top = 502 - outside;
  const bottom = top + 262 + 1.3 * outside;
  whiteCorner(x - half, top, 44, 44);
  whiteCorner(x + half, top, -44, 44);
  whiteCorner(x - half, bottom, 44, -44);
  whiteCorner(x + half, bottom, -44, -44);
}

function whiteCorner(x, y, armX, armY) {
  lineThrough([x + armX, y], [x, y], [x, y + armY]);
  stroke(16, ink);
  stroke(8, white);
}

function ringAtYourFeet({ calm, place, left, warned }) {
  if (calm) {
    stillRing(place, left);
    return;
  }
  const w = 56 + 170 * left + 40 * fade(warned, 0.14);
  const wider = 9 * fade(warned, 0.18) + 5 * swell(warned - numbers.wait / 2, 0.16);
  oval(place, 746, w, 0.12 * w);
  stroke(20 + wider, ink);
  stroke(9 + wider, red);
}

/** It doesn't get smaller. Instead it runs out clockwise, like the one around his lens. */
function stillRing(place, left) {
  oval(place, 746, 120, 14.4);
  stroke(20, ink);
  stroke(9, '#FFC9C9');
  pen.beginPath();
  pen.ellipse(place, 746, 120, 14.4, 0, -Math.PI / 2, (2 * left - 0.5) * Math.PI);
  stroke(9, red, 'butt');
}

// ---- The picture he took ----

/** It hangs in the air where he shot, and then it flies to the line. */
function pictureHeTook(now) {
  const { calm, landed, kind, age, forLine } = now;
  const life = lifeWidth();
  if (calm) {
    pen.save();
    pen.translate(onStage(landed.shot.aim, now), 824 - life * photoShape / 2);
    photo(landed.picture, life, life);
    pen.restore();
    return;
  }
  const missed = kind === 'unread';
  const flown = glide(age, landed.leaves, landed.leaves + flightTime);

  // For the line it has been standing there as his guess, and that stands higher.
  const higher = missed && forLine ? 88 * (1 - glide(age, 0.02, 0.13)) : 0;
  const from = [onStage(landed.shot.aim, now), 824 - higher - life * photoShape / 2];
  const to = onPeg(landed.peg, now);
  const crooked = 0.03 + 0.1 * fade(age, 0.35) * Math.cos(34 * age);
  pen.save();
  pen.translate(...flight(from, to, flown));
  if (missed) pen.rotate(crooked * (1 - flown) + turnInFlight(from, to, flown));
  photo(landed.picture, life, between(life * (1 + 0.09 * fade(age, 0.15)), hungWidth, flown));
  if (!missed || !forLine) whiteOfHisFlash(age);
  pen.restore();
}

/** A photo comes out of the white of his flash. */
function whiteOfHisFlash(age) {
  if (age >= 0.1) return;
  const life = lifeWidth();
  box(-0.445 * life, -0.615 * life, 0.89 * life, 0.93 * life);
  fill(white, 1 - age / 0.1);
}

/** The middle of the photo on a peg. */
function onPeg({ x }, now) {
  return [x, stringAt(x, now) + 58];
}

/** The way of a photo to its peg is a curve over a point close to where it starts. */
function flight(from, to, flown) {
  const over = [between(from[0], to[0], 0.3), to[1] - 90];
  return pointAt(pointAt(from, over, flown), pointAt(over, to, flown), flown);
}

function turnInFlight([fromX], [toX], flown) {
  return (toX > fromX ? -0.3 : 0.3) * swell(flown, 1);
}

/** A READ: he grabs it with both hands, holds it up, and things are slapped on. Then it flies to the line. */
function pictureHeHoldsUp(now) {
  const { calm, landed, age, readAge, up, away } = now;
  const { x, y, w, turn } = placeOfTheRead(now);
  const holds = (calm ? up > 0 : readAge >= 0.06) && away <= 0;
  const reach = calm ? 1 : arrive(readAge, 0.05, 0.11);
  const held = { left: x - w / 2 - 1, right: x + w / 2 + 1, y, rise: rise(now), reach };
  if (holds) arms(held);
  pen.save();
  pen.translate(x, y);
  if (up <= 0) {
    photo(landed.picture, heldWidth, w);
    if (!calm) whiteOfHisFlash(age);
  } else {
    pen.rotate(turn);
    photo(landed.picture, heldWidth, w);
    pen.scale(w / heldWidth, w / heldWidth);
    if (readAge >= 0.2) slappedOn(now);
  }
  pen.restore();
  if (holds) gloves(held);
}

function placeOfTheRead(now) {
  const { calm, landed, forLine, readAge, up, away } = now;
  const life = lifeWidth();
  const taken = [onStage(landed.shot.aim, now), 824 - (forLine && !calm ? 88 : 0) - life * photoShape / 2];
  const heldUp = [800, 574];
  if (calm) {
    const [x, y] = up ? heldUp : taken;
    return { x, y, w: up ? heldWidth : life, turn: 0 };
  }
  const turn = -0.03 * up * (1 - away) - 0.06 * swell(readAge - 0.09, 0.3);
  if (away > 0) {
    const to = onPeg(landed.peg, now);
    const [x, y] = flight(heldUp, to, away);
    return { x, y, w: between(heldWidth, hungWidth, away), turn: turn + turnInFlight(heldUp, to, away) };
  }
  const [x, y] = pointAt(taken, heldUp, up);
  return { x, y: y - 50 * swell(up, 1) + knocks(now), w: between(life, heldWidth, up), turn };
}

/** Each time something is slapped on, the photo gives way. */
function knocks({ landed, readAge }) {
  const early = howEarly(landed);
  const again = landed.again ? 9 * fade(readAge - 0.6 * early, 0.1) : 0;
  return 5 * fade(readAge - 0.33 * early, 0.1) + 5 * fade(readAge - 0.42 * early, 0.1) + again;
}

/** In a short pause the words come sooner, or nobody could read them. */
function howEarly({ pause }) {
  if (pause >= numbers.pause) return 1;
  return pause >= 0.5 ? 0.8 : 0;
}

/** Everything that stands on a READ, placed for a photo in the size he holds up, from its middle. */
function slappedOn({ calm, landed, readAge, pace }) {
  const { shot, again } = landed;
  const early = howEarly(landed);
  const bottom = heldWidth * photoShape / 2;
  const size = (since, large) => slapped(since, calm ? 1 : large);
  digits(`${(numbers.wait / pace).toFixed(1)} SEC EARLY`, 196, 180, 28);
  tape('READ', -206, bottom - 80, 54, i => size(readAge - (0.33 + 0.03 * i) * early, 1.9));
  wordsSlappedOn(whatYouDid(shot), bottom - (again ? 54 : 38), size(readAge - 0.45 * early, 1.4));
  if (again) wordsSlappedOn('Again.', bottom - 20, size(readAge - 0.6 * early, 2.2));
}

/** The size of something that is being slapped on: 0 before, then large, then 1. */
function slapped(since, large, length = 0.07) {
  return since < 0 ? 0 : between(large, 1, arrive(since, 0, length));
}

function wordsSlappedOn(text, y, size) {
  // In another font than the usual ones they would touch the letters of READ.
  const high = fitting(text, 30, 220);
  pen.save();
  growAround(212 - widthOf(text, high) / 2, y - 10, size);
  words(text, 212, y, high, ink, 'right');
  pen.restore();
}

function whatYouDid(shot) {
  if (shot.did === shot.guess) return inWords(shot, 'did');
  return shot.late ? 'Too late.' : 'There you are.';
}

// ---- You ----

function you(now) {
  const { calm, run, landed, kind, age, place, clock, turns, running, stride, warning } = now;
  const missed = kind === 'unread' && !calm;
  const sinceTurn = clock - turns.at(-1).at;
  const jump = missed ? 44 * swell(age, landed.pause) : 0;
  yourShadow(place, jump);
  for (const turn of turns) dust(turn, now);
  if (missed) {
    const pieces = 5 + Math.round(Math.min(landed.shot.points, 240) / 16);
    whatFlies(age, { x: place, y: ground - 130, pieces, speed: 820, length: 0.62, steeper: landed.room });
  }

  // Squashed by every turn and by the landing after a jump.
  const squash = 0.13 * (1 - share(sinceTurn, 0, 0.16))
    + (missed ? 0.16 * fade(age - landed.pause, 0.16) - 0.07 * swell(age, 0.2) : 0);
  const comesBack = kind === 'read' && !calm ? overshoot(age, landed.pause, landed.pause + flightTime, 2.2) : 1;
  pen.save();
  pen.translate(place, ground - jump);
  pen.scale(1.8 * (1 + squash) * run.dir, 1.8 * (1 - squash) * between(0.4, 1, comesBack));
  bigfoot({
    pose: running ? 'running' : 'standing',
    stride,
    up: overshoot(sinceTurn, 0, 0.16, 2),

    // He leans back into the skid.
    sway: calm ? 0 : 0.035 * Math.sin(2.4 * clock) + 0.22 * run.speed * run.dir / numbers.speed,
    face: yourFace(now),
    look: warning ? upToHisLens(place, run.dir) : undefined,
  }, yourColours());
  pen.restore();
}

function yourFace({ landed, kind, age, clock }) {
  if (kind === 'test' && landed.shot.hit && age < 0.4) return 'caught';
  if (landed && !landed.shot.hit && age < 0.75) return 'grins';
  return clock % 2.9 < 0.1 ? 'shut' : 'looks';
}

function upToHisLens(place, dir) {
  const angle = Math.atan2(lensAt.y - 580, (lensAt.x - place) * dir);
  return [2.2 * Math.cos(angle), 1.7 * Math.sin(angle)];
}

function yourShadow(place, jump) {
  oval(place, 748, 84 - 0.5 * jump, 12 - 0.08 * jump);
  fill(black, 0.2 - 0.002 * jump);
}

/** Six puffs where you have turned. */
function dust({ x, at }, now) {
  const gone = share(now.clock, at, at + 0.38);
  if (gone === 1) return;
  for (let i = 0; i < 6; i++) {
    const sideways = (i - 2.5) * (14 + 26 * gone);
    disc(onStage(x, now) + sideways, 748 - i % 3 * 14 * gone, 8 * (1 - 0.6 * gone), white, 0.7 * (1 - gone));
  }
}

/** When you get away something flies, and the less he expected it, the more. Also when you get all of the name. */
function whatFlies(age, { x, y, pieces, speed: fastest, length, steeper }) {
  if (age < 0 || age >= length) return;
  const { w, h, radius } = night.flies;
  const size = 1 - 0.7 * share(age / length, 0.6, 1);
  for (let i = 0; i < pieces; i++) {
    const side = i % 2 ? 1 : -1;

    // Steeper on the side where his words will stand.
    const lowest = side === steeper ? 0.34 : 0.06;
    const angle = Math.PI * between(lowest, 0.48, 0.7549 * i % 1);
    const speed = fastest * (0.4 + 0.6 * (0.5698 * i % 1));
    const sideways = side * (30 + Math.cos(angle) * speed * age);
    const up = Math.sin(angle) * speed * 1.15 * age - 900 * age ** 2;
    pen.save();
    pen.translate(x + sideways, y - up);
    pen.rotate(i + age * (5 + 4 * (i % 3)));
    pen.scale(size, size);
    box(-w / 2, -h / 2, w, h, radius);
    stroke(6, yourColours().fur);
    fill(night.colours[i % 3 ? 0 : 1]);
    pen.restore();
  }
}

// ---- Words and numbers ----

/** What you got and what he had thought, beside you and never over his picture. */
function pointsAndThought({ calm, landed, age, soon, place }) {
  if (calm && age >= 0.8) return;
  const came = calm ? longTime : age;
  const { shot, room } = landed;
  const points = `+${shot.points}`;
  const sentence = thought(shot);
  const size = Math.min(Math.max(48 + shot.points / 6, 60), 92);
  const w = Math.max(widthOf(points, size), widthOf(sentence, 40));
  const x = Math.min(Math.max(place + room * (134 + w / 2), w / 2 + 24), 1576 - w / 2);
  const gone = Math.max(share(age, 0.8, 0.9), 1 - share(soon, 0, 0.07));
  pen.save();
  pen.globalAlpha = 1 - gone;
  pen.translate(0, -40 * gone);
  outlinedWords(sentence, x - room * 30 * (1 - arrive(came, 0.02, 0.14)), 650, 40);
  growAround(x, 596, overshoot(came, 0, 0.15, 2.6));
  outlinedWords(points, x, 596, size);
  pen.restore();
}

function thought(shot) {
  const bet = inWords(shot, 'bet');
  if (shot.fired) return `He bet ${bet}`;
  if (shot.chance[shot.guess] < 0.4) return "He wasn't sure.";
  return shot.where === shot.guess ? 'He almost had you.' : `He almost bet ${bet}`;
}

function hisSign(now) {
  const { calm, sign: { lines, came, gone }, clock, digit } = now;
  if (!lines) return;
  const moves = clock < gone ? overshoot(clock - came, 0, 0.24, 0.9) : 1 - glide(clock - gone, 0, 0.12);
  const open = calm ? Number(clock < gone) : moves;
  const forDigit = digit ? 120 : 0;
  const w = Math.max(...lines.map(line => widthOf(line, 44))) + 136 + forDigit;
  const h = 52 + 54 * lines.length;
  const y = 334;
  pullOpen({ w, h, y, open, rise: rise(now) }, () => {
    if (digit) digitOfTheCount(now, 800 - w / 2 + 66, y + h / 2 - 46, 92);
    lines.forEach((line, i) => words(line, 800 + forDigit / 2, y + 68 + 54 * i, 44, ink, 'center'));
  });
}

/** The line sees only the digit. The 1 stays on the sign while it closes. */
function hisSignForTheLine(now) {
  const { calm, sign: { lines, came }, clock, run, digit } = now;
  if (!lines) return;
  const moves = digit ? overshoot(clock - came, 0, 0.24, 0.9) : 1 - glide(run.time, 0, 0.12);
  const open = calm ? Number(digit > 0) : moves;
  const shown = digit || 1;
  const h = 168;
  const y = 334;
  pullOpen({ w: 172, h, y, open, rise: rise(now) }, () => {
    digitOfTheCount({ ...now, digit: shown }, 800 - widthOfTape(`${shown}`, 108) / 2, y + h / 2 - 54, 108);
  });
}

function digitOfTheCount({ calm, digit, run, start }, x, y, h) {
  const since = calm ? longTime : run.time - start * digit / 3;
  tape(String(digit), x, y, h, () => between(1.7, 1, arrive(since, 0, 0.16)));
}

/**
 * He pulls a board open with both hands, and `open` goes from 0 to 1. What stands on it doesn't shrink, it is cut off
 * at the edges. His hands are at half its height, if nothing else is said.
 */
function pullOpen({ w, h, y, hands = y + h / 2, open, rise }, writeOnIt) {
  if (open <= 0.02) return;
  const x = 800 - w * open / 2;
  const held = { left: x, right: x + w * open, y: hands, rise, reach: 1 };
  arms(held);
  box(x + 12, y + 14, w * open, h, 6);
  fill(black, 0.26);
  box(x, y, w * open, h, 6);
  fill(white);
  pen.save();
  pen.clip();
  writeOnIt();
  pen.restore();
  gloves(held);
}

function pointsAtTheEdge({ calm, points, pointsAt, clock }) {
  pen.save();
  growAround(80, 884, calm ? 1 : 1 + 0.2 * swell(clock - pointsAt, 0.26));
  words(withComma(Math.round(points)), 80, 884, 62, white);
  pen.restore();
}

/** A stroke for each second of the run. */
function timeAtTheEdge({ run }) {
  const left = numbers.length - run.time;
  for (let i = 0; i < numbers.length; i++) {
    const h = i < 10 ? 44 : 28;
    box(1520 - (numbers.length - i) * 12, 884 - h, 7, h, 2);
    fill(white, i < left ? 1 : 0.3);
  }
}

/** Nobody has points or time in the show, and everybody can read what this is and how to play it. */
function lowerEdgeOfTheShow({ running, dir }, { side, touch }) {
  tape('UNREADABLE', 80, 842, 42, undefined, white);
  if (side === 'line') words("Who's next?", 1520, 880, 60, white, 'right');
  else if (touch) words('Hold left or right', 1520, 880, 40, white, 'right');
  else drawKeys('Press ◀ or ▶', 1520, 872, 40, running ? dir : 0, 'right');
}

/** In the show whoever stands in front of the player's window is the next player, and not in the line. */
function wordsForTheLine({ calm, run, landed, kind, age, readAge }, show, replay) {
  if (run.shots.length < numbers.tests) {
    words('Warm-up', 80, 262, 46, white);
    return;
  }
  const forThePlayer = ['The crowd sees', 'his guess.', "You won't."];
  const forTheLine = replay ? ['What the', 'crowd saw'] : ['You see his guess.', "The player can't."];
  const lines = show?.side === 'player' ? forThePlayer : forTheLine;
  lines.forEach((line, i) => words(line, 1520, 262 + 56 * i, 46, white, 'right'));

  // A READ counts only when the word is on the picture.
  const read = kind === 'read';
  const sure = run.shots.filter(shot => shot.sure && !(read && readAge < 0.33 && shot === landed.shot));
  const title = sure.length ? "He's right" : "He's learning...";
  words(title, 80, 262, fitting(title, 46, 440), white);
  if (!sure.length) return;
  const right = sure.filter(({ hit }) => hit).length;
  const larger = landed?.shot.sure ? 0.15 * swell(age, 0.3) : 0;
  const grows = read ? 0.45 * swell(readAge - 0.33, 0.3) : larger;
  pen.save();
  growAround(80, 336, calm ? 1 : 1 + grows);
  words(`${right} of ${sure.length}`, 80, 336, 76, white);
  pen.restore();
}

function howLongAgo({ pace }) {
  words(`${(numbers.wait / pace).toFixed(1)} seconds`, 80, 262, 60, white);
  words('earlier', 80, 328, 60, white);
}

// ---- The forest ----

/** Each tree is a place and a height. Of each row only what lies between `top` and 730 is there. */
const farRow = {
  foot: 720,
  top: 320,
  opacity: 0.09,
  trees: [
    [118, 250], [250, 360], [420, 270], [556, 340], [1010, 300], [1142, 380], [1290, 270], [1420, 350], [1590, 290],
  ],
};
const nearRow = {
  foot: 724,
  top: 40,
  opacity: 0.15,
  trees: [[40, 620], [338, 440], [1246, 470], [1548, 660]],
  front: true,
};

/** The front row jumps when he was sure and you got away. A new colour comes out of his lamp. */
function forest({ sky, clock, far, kind, age, landed, calm }) {
  const jump = kind === 'unread' && !calm ? night.jump * swell(age, landed.pause) : 0;
  const since = clock - sky.since;
  if (since >= 0.5) {
    forestIn(sky.colour, far, jump, calm);
    return;
  }
  forestIn(sky.before, far, jump);
  pen.save();
  circle(lampAt.x, lampAt.y, 1500 * (since / 0.5) ** 1.6);
  pen.clip();
  forestIn(sky.colour, far, 0);
  pen.restore();
}

/** The back row seems further away because it moves only half as fast. With less motion both move as one. */
function forestIn(colour, far, jump, calm) {
  pen.drawImage(sky(colour), 0, 0, wide, high);
  rowOfTrees(farRow, calm ? far : far / 2, 0);
  rowOfTrees(nearRow, far, jump);
  box(0, horizon, wide, high - horizon);
  fill(ink, 0.24);
}

function sky(colour) {
  return kept(`sky ${colour}`, wide, high, () => {
    const light = pen.createRadialGradient(800, 600, 100, 800, 560, 1050);
    light.addColorStop(0, 'rgb(255 255 255 / 0.16)');
    light.addColorStop(0.5, 'rgb(255 255 255 / 0)');
    light.addColorStop(1, 'rgb(0 0 0 / 0.13)');
    box(0, 0, wide, high);
    fill(skies[colour]);
    fill(light);
  });
}

/** It has no ends: what sticks out on one side comes in on the other. */
function rowOfTrees({ foot, top, opacity, trees, front }, moved, jump) {
  const h = 730 - top;
  const copy = kept(`trees ${top}`, wide, h, () => {
    pen.translate(0, -top);
    for (const [x, height] of trees) {
      for (const round of [-wide, 0, wide]) {
        pen.beginPath();
        night.tree(x + round, foot, height);
        fill(ink, opacity);
      }
      if (front) night.aroundATree?.(x, foot, height, opacity);
    }
  });

  // Whole pixels, or the edges would shimmer while the picture moves.
  const pixels = Math.round(moved * unit) % canvas.width;
  const x = (pixels > 0 ? -pixels : -pixels - canvas.width) / unit;
  pen.drawImage(copy, x, top - jump, wide, h);
  pen.drawImage(copy, x + wide, top - jump, wide, h);
}

// ---- The night in the stands ----

/** Adds somebody with both hands up to the path. It's see-through, so all of it has to be one single fill. */
function fan(x, y, height) {
  const size = height / 100;
  for (const side of [-1, 1]) {
    const elbow = [x + 11 * side * size, y - 36 * size];
    addBar([x + 2 * side * size, y + 6 * size], elbow, 9 * size);
    addBar(elbow, [x + 23 * side * size, y - 57 * size], 8.6 * size);
    pen.save();
    pen.translate(x + 24.5 * side * size, y - 59 * size);
    pen.rotate(0.3 * side);
    pen.scale(0.94 * size, 0.94 * size);
    addHand(side);
    pen.restore();
  }
}

/** Adds a hand to the path, its palm around (0, 0). The left one shows five fingers and the right one four. */
function addHand(side) {
  pen.roundRect(-12, -21, 24, 23, 8);
  addBar([-7 * side, -5], [-22.5 * side, -14], 6.8);
  addBar([-7.6 * side, -15], [-18.5 * side, -32.5], 6.4);
  addBar([-2.6 * side, -15], [-6.6 * side, -40], 6.4);
  addBar([2.6 * side, -15], [6.6 * side, -40], 6.4);
  if (side < 0) addBar([7.6 * side, -15], [18.5 * side, -32.5], 6.4);
}

/** What you hold up, in Bigfoot's units. */
function foamHand(side, { fur, cloth }) {
  const [colour, other] = side < 0 ? cloth : [cloth[1], cloth[0]];
  pen.save();
  pen.translate(39 * side, -95);
  pen.rotate(0.12 * side);
  pen.scale(0.86, 0.86);
  pen.beginPath();
  addHand(side);
  stroke(5, fur);
  fill(colour);
  if (side > 0) foldedFinger(colour, fur);
  box(-10.5, 0, 21, 8, 2);
  fill(other);
  stroke(2.6, fur);
  pen.restore();
}

function foldedFinger(colour, fur) {
  lineThrough([8, -17], [3.5, -9]);
  stroke(9.4, fur);
  lineThrough([8.6, -18], [3.5, -9]);
  stroke(5.4, colour);
}

/** What you wear, in Bigfoot's units. It doesn't fit. */
function shirt(sleeves, { fur, cloth: [first, second] }) {
  for (const [from, to] of sleeves) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    lineThrough(from, pointAt(from, to, 1 + 2.2 / length));
    stroke(18.6, fur, 'butt');
  }
  outlineOfTheShirt();
  stroke(4.6, fur);
  for (const [from, to] of sleeves) {
    lineThrough(from, to);
    stroke(14.4, first, 'butt');
    lineThrough(pointAt(from, to, 0.8), to);
    stroke(14.4, second, 'butt');
  }
  outlineOfTheShirt();
  fill(first);
  pen.save();
  pen.clip();
  lineThrough([-32, -53], [-16, -49], [0, -47.6], [16, -49], [32, -53]);
  stroke(6.5, second, 'butt');
  pen.restore();
  collar(second);
}

function outlineOfTheShirt() {
  lineThrough([-13, -79], [-25, -76], [-28.5, -61], [-27, -44]);
  pen.quadraticCurveTo(0, -37, 27, -44);
  pen.lineTo(28.5, -61);
  pen.lineTo(25, -76);
  pen.lineTo(13, -79);
  pen.quadraticCurveTo(0, -67, -13, -79);
  pen.closePath();
}

function collar(colour) {
  pen.beginPath();
  pen.moveTo(-13, -77.6);
  pen.quadraticCurveTo(0, -65.4, 13, -77.6);
  stroke(3, colour, 'butt');
}

// ---- The night in the code ----

/** How long the bars of each line are, in hundredths of the tree. */
const code = [[5], [4, 9], [17], [5, 16], [12, 5, 6], [30], [6, 18], [21, 4, 8], [9, 27], [44], [7, 22, 6], [30, 18]];

/** Adds a pine to the path that is made of indented lines. */
function linesOfCode(x, y, height) {
  const line = height / 13.2;
  const gap = 2.2;
  code.forEach((bars, i) => {
    const whole = bars.reduce((sum, bar) => sum + bar, gap * (bars.length - 1));
    let left = x - whole / 200 * height;
    for (const bar of bars) {
      pen.roundRect(left, y - height + line * i, bar / 100 * height, 0.4 * line, 0.2 * line);
      left += (bar + gap) / 100 * height;
    }
  });
  pen.rect(x - 0.02 * height, y - 1.1 * line, 0.04 * height, 1.1 * line);
}

/** One on each side of a tree, but only if both fit onto the stage. */
function braces(x, y, height, opacity) {
  if (x <= 0.4 * height || x >= wide - 0.4 * height) return;
  for (const side of [-1, 1]) {
    pen.save();
    pen.globalAlpha = opacity;
    pen.translate(x + 0.31 * height * side, y - 0.4 * height);
    pen.scale(height / 140 * side, height / 140);
    lineOfABrace();
    stroke(9, ink);
    pen.restore();
  }
}

/** A closing one, 82 high, its middle at (0, 0). In a mirror it opens. */
function lineOfABrace() {
  pen.beginPath();
  pen.moveTo(-9, -41);
  pen.bezierCurveTo(4, -41, 1, -28, 1, -18);
  pen.bezierCurveTo(1, -7, 4, -2, 11, 0);
  pen.bezierCurveTo(4, 2, 1, 7, 1, 18);
  pen.bezierCurveTo(1, 28, 4, 41, -9, 41);
}

/** What you hold up, and your hand over it, in Bigfoot's units. */
function brace(side, { fur, skin, cloth: [colour] }) {
  pen.save();
  pen.translate(41 * side, -86);
  pen.scale(side, 1);
  lineOfABrace();
  stroke(13, fur);
  stroke(7.6, colour);
  pen.restore();
  disc(37 * side, -100, 7, fur);
  disc(37 * side, -100, 5.2, skin);
}

/** What everybody wears at a conference for developers, in Bigfoot's units. `turn` is how far the card swings. */
function badge(sleeves, { fur, cloth: [cord, card] }, turn) {
  lineThrough([-15, -80], [0, -60], [15, -80]);
  stroke(7.6, fur);
  stroke(4.8, cord);
  pen.save();
  pen.translate(0, -61);
  pen.rotate(turn);
  box(-12.5, 0, 25, 29, 2);
  fill(card);
  stroke(2, fur);
  photoOnTheBadge();
  lineThrough([-6.5, 25], [6.5, 25]);
  stroke(2, fur, 'butt');
  pen.restore();
}

/** Blurry, as on any photo of you. */
function photoOnTheBadge() {
  pen.save();
  box(-9.5, 3, 19, 18);
  fill('#C9C8C4');
  pen.clip();
  for (let i = -3; i <= 3; i++) {
    const moved = 1.4 * i;
    const figure = [[0, 5], [3, 9.5], [6.5, 14], [7, 21], [-7, 21], [-6.5, 14], [-3, 9.5]];
    polygon(...figure.map(([x, y]) => [x + moved, y]));
    fill('#232124', 0.2);
  }
  pen.restore();
}

// ---- The night in the woods ----

/** Adds a pine to the path. Both sides are the same. */
function pine(x, y, height) {
  const branches = [1, 2, 3].flatMap(i => [[0.05 + 0.045 * i, -1 + 0.215 * i], [0.03 * i, -1 + 0.2 * i]]);
  const right = [...branches, [0.23, -0.14], [0.025, -0.13], [0.025, 0]];
  const left = right.map(([sideways, up]) => [-sideways, up]).reverse();
  pen.moveTo(x, y - height);
  for (const [sideways, up] of [...right, ...left]) pen.lineTo(x + sideways * height, y + up * height);
  pen.closePath();
}

/** What you hold up, in Bigfoot's units, so that he takes you for a tree. */
function twig(side, { fur, cloth: [green] }) {
  pen.save();
  pen.translate(37 * side, -103);
  pen.rotate(0.16 * side);
  lineThrough([0, 5], [0, -18]);
  stroke(3, fur);
  for (const [x, y, turn] of [[-7, -6, -0.9], [7, -10, 0.9], [-5, -17, -0.5], [5, -20, 0.5]]) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    oval(0, 0, 4.4, 8);
    fill(green);
    pen.restore();
  }
  pen.restore();
}

// ---- Photos ----

/** A photo with its shadow, its middle at (0, 0). It is kept in the size in which it's mostly seen. */
function photo(picture, keptWidth, w) {
  const h = w * photoShape;
  box(-0.47 * w, 0.045 * w - h / 2, w, h, 3);
  fill(black, 0.26);
  pen.drawImage(photoCopy(picture, keptWidth), -w / 2, -h / 2, w, h);
}

/** What is on a photo makes its name, so after a while nothing new has to be drawn. */
function photoCopy(picture, w) {
  const h = w * photoShape;
  return kept(`photo ${w} ${JSON.stringify(picture)}`, w, h, () => card(picture, w, h));
}

/** The white card, and what was in front of his lens. Only the large ones have a black strip for the date. */
function card(picture, w, h) {
  const border = 0.055 * w;
  const foot = 0.215 * w;
  const strip = w > 200 ? 0.1 * w : 0;
  const innerWidth = w - 2 * border;
  const innerHeight = h - border - foot - strip;
  box(0, 0, w, h, 0.012 * w);
  fill(white);
  pen.save();
  box(border, border, innerWidth, innerHeight);
  pen.clip();
  pen.translate(border, border);
  greyForest(innerWidth, innerHeight);
  pen.translate(innerWidth / 2, 0);
  if (picture.pose) sharpBigfoot(picture, w, innerHeight);
  if (picture.smear) blurryBigfoot(picture, w, innerWidth, innerHeight);
  pen.restore();
  box(border, border + innerHeight, innerWidth, strip);
  fill('#1B1A1D');
  const text = picture.words ?? night.years[picture.old];
  if (!text) return;
  const size = fitting(text, foot * (strip ? 0.84 : 1.1), 0.96 * innerWidth);
  words(text, w / 2, h - 0.27 * foot, size, ink, 'center');
}

function greyForest(w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, '#E9E8E4');
  light.addColorStop(1, '#C6C5C1');
  box(0, 0, w, h);
  fill(light);
  for (const [x, height] of [[0.04, 0.8], [0.3, 0.55], [0.74, 0.62], [0.97, 0.92]]) {
    pen.beginPath();
    night.tree(x * w, 0.93 * h, height * h);
    fill('#ABAAA7');
  }
  box(0, 0.91 * h, w, 0.09 * h);
  fill('#8D8C89');
}

function sharpBigfoot({ pose, dir, face }, w, h) {
  pen.save();
  standInThePhoto(dir, w, h);
  bigfoot({ pose, face }, { fur: '#232124', skin: '#EDECE8', cloth: [night.grey, '#F2F1ED'] });
  pen.restore();
}

/** Many faint copies of him next to each other. In the blur he wears and holds nothing. */
function blurryBigfoot({ smear, dir }, w, innerWidth, h) {
  const copy = kept(`blurry ${w} ${dir}`, w, h, () => {
    pen.translate(w / 2, 0);
    standInThePhoto(dir, w, h);
    bigfoot({ pose: 'running', face: 'shut' }, { fur: '#232124', skin: '#55535A' });
  });
  const count = 9 + 2 * smear;
  const spread = (0.12 + 0.1 * smear) * innerWidth;
  pen.save();
  pen.globalAlpha = 2.3 / count;
  for (let i = 0; i < count; i++) {
    pen.drawImage(copy, -w / 2 + (i / (count - 1) - 0.5) * spread, 0, w, h);
  }
  pen.restore();
}

function standInThePhoto(dir, w, h) {
  const size = w / 256 * 1.8;
  pen.translate(0, 0.985 * h);
  pen.scale(size * dir, size);
}

// ---- The line with the photos ----

function stringWithPhotos(now) {
  lineThrough(...Array.from({ length: 41 }, (_, i) => [40 * i, stringAt(40 * i, now)]));
  stroke(4, ink);
  now.pegs.forEach((peg, i) => photoOnPeg(peg, i, now));
}

/** How high the string hangs at x. It gives way around a photo that has just arrived. */
function stringAt(x, { newest, clock }) {
  const y = 40 + 40 * Math.sin(Math.PI * Math.abs(x - 800) / 800);
  if (!newest) return y;
  const since = clock - newest.arrives;
  const near = Math.exp(-(((x - newest.x) / 170) ** 2));
  return y + 12 * Math.sin(17 * since) * Math.exp(-6 * since) * near;
}

function photoOnPeg({ x, picture, arrives, before }, i, now) {
  const since = now.clock - arrives;
  const hangs = since >= 0 ? picture : before;
  if (!hangs) return;
  const y = stringAt(x, now);
  const swinging = since >= 0 && since < 1.5 && !now.calm ? Math.sin(14 * since) * 0.22 * Math.exp(-4.5 * since) : 0;
  pen.save();
  pen.translate(x, y);
  pen.rotate((37 * i % 7 - 3) * 0.02 + swinging);
  pen.translate(0, 58);
  photo(hangs, hungWidth, hungWidth);
  pen.restore();
  box(x - 5, y - 11, 10, 28, 3);
  fill(ink);
}

// ---- The camera ----

function camera(he) {
  legs.forEach(({ hip }, i) => leg([hip + he.x, 300 + he.y], he.feet[i]));
  pen.save();
  pen.translate(he.x, he.y);
  turnAround(800, 316, he.lean);
  pen.save();
  turnAround(628, 188, he.arm);
  lamp(he.charge);
  pen.restore();
  hump();
  shutterButton(he.pressed);
  housing();
  pen.save();
  turnAround(628, 188, he.arm);
  if (he.flash) flash(he.flash);
  if (he.smokes) smoke(he.age);
  pen.restore();
  lens(he);
  if (he.snap) warningGoesOut(he.snap);
  pen.restore();
}

function leg(hip, foot) {
  lineThrough(hip, foot);
  stroke(30, ink);
  stroke(17, white);
}

/** A flash dish on an arm. It fills with light until he shoots. */
function lamp(charge) {
  const { x, y } = lampAt;
  lineThrough([640, 190], [566, 170], [540, 120]);
  stroke(30, ink);
  stroke(17, white);
  circle(x, y, 58);
  outline(7);
  fill(shade);
  disc(x, y, 40, '#C9C4D2');
  disc(x, y, between(20, 50, charge), white, 0.6 * charge);
  disc(x, y, between(14, 34, charge), white);
}

function hump() {
  polygon([716, 84], [744, 38], [856, 38], [884, 84]);
  outline(7);
  fill(white);
}

function shutterButton(pressed) {
  box(912, pressed ? 71 : 62, 48, 26, 8);
  outline(7);
  fill(red);
}

function housing() {
  box(610, 80, 380, 236, 34);
  outline(7);
  fill(white);
  box(610, 138, 380, 112);
  fill(shade);
  box(640, 98, 60, 26, 8);
  fill(ink);
}

/** A round light and a star on it. Every second point of the star is short. */
function flash(size) {
  const { x, y } = lampAt;
  const light = pen.createRadialGradient(x, y, 10, x, y, 250 * size);
  light.addColorStop(0, white);
  light.addColorStop(0.35, 'rgb(255 255 255 / 0.6)');
  light.addColorStop(1, 'rgb(255 255 255 / 0)');
  disc(x, y, 250 * size, light);
  const reach = [118, 46, 150, 46];
  polygon(...Array.from({ length: 24 }, (_, i) => around(lampAt, i / 24 * 2 * Math.PI, reach[i % 4] * size)));
  fill(white);
}

function smoke(age) {
  for (let i = 0; i < 3; i++) {
    const x = lampAt.x + (i - 1) * (16 + 60 * age);
    const y = lampAt.y - (i === 1 ? 50 : 34) - 150 * age;
    disc(x, y, 13 + 44 * age, white, 0.75 * (1 - age / 0.4));
  }
}

/** At a warning it jumps at you, and the little light of the camera with it. */
function lens(he) {
  const { x, y } = lensAt;
  pen.save();
  growAround(x, y, 1 + 0.07 * he.snap);
  disc(x, y, 122, ink);
  disc(950, 112, 11, he.warns ? red : '#B9B3C4');
  disc(x, y, 114, he.warns ? '#FFC9C9' : white);
  if (he.warns) timeLeft(he.left);
  disc(x, y, 88, ink);
  eye(he);
  if (he.lid > 0.97) shutLid();
  else if (he.lid > 0.01) openLid(he);
  pen.restore();
}

/** The red ring runs out clockwise, from the top. */
function timeLeft(left) {
  pen.beginPath();
  pen.arc(lensAt.x, lensAt.y, 101, -Math.PI / 2, (2 * left - 0.5) * Math.PI);
  stroke(26, red, 'butt');
}

function eye({ gaze, pupil }) {
  const middle = { x: lensAt.x + gaze[0], y: lensAt.y + gaze[1] };
  const { x, y } = middle;
  const light = pen.createRadialGradient(x - 24, y - 26, 4, x, y, 66);
  light.addColorStop(0, '#A7B4FF');
  light.addColorStop(0.5, '#4350B8');
  light.addColorStop(1, '#1B1A44');
  disc(x, y, 54, light);
  polygon(...Array.from({ length: 6 }, (_, i) => around(middle, 0.3 + i * Math.PI / 3, pupil)));
  fill('#08070B');
  disc(x - 21, y - 24, 12, white);
  disc(x + 21, y + 20, 5.5, white);
}

/** In a straight line. He never smiles. */
function shutLid() {
  const { x, y } = lensAt;
  disc(x, y, 89, shade);
  lineThrough([x - 66, y + 16], [x + 66, y + 10]);
  stroke(9, ink);
}

function openLid({ lid, tilt }) {
  const { x, y } = lensAt;
  const edge = y + 178 * lid - 92;
  pen.save();
  circle(x, y, 89);
  pen.clip();
  turnAround(x, y, tilt);
  box(x - 110, y - 110, 220, edge - y + 112);
  fill(shade);
  box(x - 110, edge, 220, 8);
  fill(ink);
  pen.restore();
}

/** Once, as a red circle around the lens. */
function warningGoesOut(snap) {
  pen.save();
  pen.globalAlpha = snap;
  ring(lensAt.x, lensAt.y, 122 + 90 * (1 - snap), 18 * snap, red);
  pen.restore();
}

// ---- His arms ----
// What he holds is given as { left, right, y, rise, reach }: its two edges, how high his hands are, how far his body is
// down, and how far he has put out his arms, from 0 to 1. The arms lie behind it and the gloves over it.

function arms(held) {
  for (const side of [-1, 1]) {
    const shoulder = [800 + 160 * side, 250 + held.rise];
    const elbow = [edgeOf(held, side) + 34 * side, 330 + held.rise / 2];
    lineThrough(shoulder, pointAt(shoulder, elbow, held.reach), handAt(held, side));
    stroke(34, ink);
    stroke(20, white);
  }
}

function gloves(held) {
  for (const side of [-1, 1]) {
    const [handX, y] = handAt(held, side);
    const x = handX - 6 * held.reach * side;
    box(x - 24, y - 40, 48, 80, 24);
    outline(5);
    fill(white);

    // Three fingers, one under the other. They reach over the edge onto the thing.
    for (const lower of [-14, 4, 22]) {
      box(side < 0 ? x - 8 : x - 34, y + lower - 9, 42, 18, 9);
      outline(4);
      fill(white);
    }
  }
}

function handAt(held, side) {
  return pointAt([800 + 160 * side, 250 + held.rise], [edgeOf(held, side) + 6 * side, held.y], held.reach);
}

function edgeOf({ left, right }, side) {
  return side < 0 ? left : right;
}

// ---- Bigfoot ----
// In units of his own: his feet stand at (0, 0), his head ends at -117, and he looks to the right.

function yourColours() {
  return { fur: '#4A2112', skin: '#F6D2A8', cloth: night.colours };
}

function bigfoot({ pose, stride, sway, up, face, look }, colours) {
  pen.save();
  if (pose === 'running') runningBigfoot(stride, colours);
  else standingBigfoot(sway, up, colours);
  head(pose === 'running' ? 5 : 0, face, look, colours);
  pen.restore();
}

/** `stride` is an angle, and one full turn is two steps. On a photo he is in the middle of one. */
function runningBigfoot(stride = Math.PI / 2, colours) {
  const back = -0.515 - 0.415 * Math.sin(stride);
  const fore = 0.713 + 0.413 * Math.sin(stride);
  pen.translate(0, -7 * Math.cos(stride) ** 2);
  runningLeg(stride + Math.PI, colours);
  runningLeg(stride, colours);
  leanAboveTheLegs(-0.17);
  const wrist = swing(swing([-22, -68], back, 25), back + 0.8, 21);
  arm([[-22, -68], swing([-22, -68], back, 25), wrist], colours);
  body(colours);
  const elbow = swing([22, -68], fore, 23.3);
  arm([[22, -68], elbow, swing(elbow, 0.63 - 0.07 * Math.sin(stride), 19)], colours);
  if (!colours.cloth) return;
  const sleeves = [[-20, back], [20, fore]].map(([x, angle]) => [[x, -70], swing([x, -70], angle, 16)]);
  night.wear?.(sleeves, colours, 0.3 + 0.12 * Math.sin(stride));
}

/** `up` is how far he holds up what the night gives him. */
function standingBigfoot(sway = 0, up = 1, colours) {
  limb([[-9, -30], [-11, -7]], 13, colours);
  limb([[9, -30], [11, -7]], 13, colours);
  foot(-19, -5, colours);
  foot(9, -5, colours);
  leanAboveTheLegs(sway);
  body(colours);
  for (const side of [-1, 1]) raisedArm(side, up, colours);
  night.wear?.([-1, 1].map(side => [[21 * side, -70], [34 * side, between(-60, -78, up)]]), colours, 0.04);
}

function leanAboveTheLegs(lean) {
  pen.transform(1, 0, lean, 1, 0, 0);
}

/** The next joint. At an angle of 0 it hangs straight down, and a positive one swings forward. */
function swing([x, y], angle, length) {
  return [x + length * Math.sin(angle), y + length * Math.cos(angle)];
}

function runningLeg(phase, colours) {
  const thigh = 0.95 * Math.sin(phase);

  // A knee never bends forward.
  const shin = thigh - Math.max(0.05, 0.66 + 0.09 * Math.sin(phase) + 0.675 * Math.cos(phase));
  const hip = [7 * Math.sin(phase), -32];
  const knee = swing(hip, thigh, 20);
  const ankle = swing(knee, shin, 15);
  limb([hip, knee, ankle], 12.5, colours);
  pen.save();
  pen.translate(...ankle);
  pen.rotate(-0.55 * shin);
  foot(-2, 4, colours);
  pen.restore();
}

function foot(x, y, { fur, skin }) {
  oval(x + 8, y, 20, 7.4);
  fill(skin);
  stroke(3, fur);
  for (const toe of [x + 15, x + 20.5]) {
    lineThrough([toe, y - 4], [toe + 1, y + 1.5]);
    stroke(2, fur);
  }
}

function raisedArm(side, up, colours) {
  const elbow = pointAt([41 * side, -55], [39 * side, -80], up);
  const wrist = pointAt([46 * side, -38], [37 * side, -100], up);
  arm([[23 * side, -69], elbow, wrist], colours);
  if (up <= 0.05) return;

  // What he holds is drawn for an arm that is all the way up. It comes along with the hand and grows.
  pen.save();
  pen.translate(...wrist);
  pen.scale(up, up);
  pen.translate(-37 * side, 100);
  night.hold(side, colours);
  pen.restore();
}

function arm(joints, colours) {
  limb(joints, 11.5, colours);
  disc(...joints.at(-1), 5.6, colours.skin);
}

/** A furry piece from joint to joint, `w` wide. */
function limb(joints, w, { fur }) {
  for (let i = 1; i < joints.length; i++) {
    const [[fromX, fromY], [toX, toY]] = [joints[i - 1], joints[i]];
    const length = Math.hypot(toX - fromX, toY - fromY);
    const acrossX = (toY - fromY) / length * w / 2;
    const acrossY = (fromX - toX) / length * w / 2;
    furry([
      [fromX + acrossX, fromY + acrossY],
      [toX + acrossX, toY + acrossY],
      [toX - acrossX, toY - acrossY],
      [fromX - acrossX, fromY - acrossY],
    ], 2.6, fur);
  }
  for (const joint of joints) disc(...joint, w / 2, fur);
}

function body({ fur }) {
  furry([
    [0, -117], [7, -112], [14, -101], [17, -84], [25, -76], [28, -62], [27, -46], [25, -34], [15, -24],
    [-15, -24], [-25, -34], [-27, -46], [-28, -62], [-25, -76], [-17, -84], [-14, -101], [-7, -112],
  ], 3.4, fur);
}

/** A shape with tufts of hair on its edges. Its corners go round clockwise, or the hair would grow inwards. */
function furry(corners, tuft, colour) {
  const hair = corners.flatMap((corner, i) => {
    const next = corners[(i + 1) % corners.length];
    const [alongX, alongY] = [next[0] - corner[0], next[1] - corner[1]];
    const length = Math.hypot(alongX, alongY);
    const count = Math.max(1, Math.round(length / 7));
    return Array.from({ length: count }, (_, n) => {
      const [x, y] = pointAt(corner, next, (n + 0.7) / count);

      // It hangs down a little.
      const tip = [x + alongY / length * tuft, y - alongX / length * tuft + 0.7 * tuft];
      return [pointAt(corner, next, n / count), tip];
    }).flat();
  });
  polygon(...hair);
  fill(colour);
}

function head(x, face, look, colours) {
  const { fur, skin } = colours;
  pen.save();
  pen.translate(x, -88);
  oval(0, 0, 13, 13.5);
  fill(skin);
  furry([[15, -9], [-15, -9], [-15, -16], [15, -16]], 5.5, fur);
  faces[face](fur, look);
  oval(0, 4.6, 2.6, 1.8);
  fill(fur);
  pen.restore();
}

/** Eyes and mouth, from the middle of his face. */
const faces = {
  looks(fur, look = [1.5, -0.9]) {
    openEye(-5.3, 4.6, 2.2, look, fur);
    openEye(5.3, 4.6, 2.2, look, fur);
    mouth(fur, [-4, 9.4], [5, 9.4]);
  },
  grins(fur) {
    openEye(-5.3, 4.6, 2.2, [2.2, 0], fur);
    openEye(5.3, 4.6, 2.2, [2.2, 0], fur);
    teeth(fur);
  },
  caught(fur) {
    openEye(-6, 6.4, 1.9, [0, 0], fur);
    openEye(6, 6.4, 1.9, [0, 0], fur);
    oval(0, 10.2, 2.7, 3.2);
    fill(fur);
  },
  blinks(fur) {
    shutEye(-5.6, fur);
    openEye(5.6, 4.8, 2.2, [-1, 0.6], fur);
    mouth(fur, [-5, 10.4], [5, 8]);
  },
  shut(fur) {
    shutEye(-5.6, fur);
    shutEye(5.6, fur);
    mouth(fur, [-5, 9.4], [0, 8.2], [5, 9.4]);
  },
};

function openEye(x, radius, pupilRadius, [lookX, lookY], fur) {
  disc(x, 0, radius, white);
  ring(x, 0, radius, 1.5, fur);
  disc(x + lookX, lookY, pupilRadius, fur);
}

function shutEye(x, fur) {
  lineThrough([x - 4, 0], [x, 1.4], [x + 4, 0]);
  stroke(2.4, fur);
}

function mouth(fur, ...points) {
  lineThrough(...points);
  stroke(2.2, fur);
}

function teeth(fur) {
  box(-7, 6.8, 14, 5.4, 2.6);
  fill(white);
  stroke(1.6, fur);
  for (const x of [-2.4, 2.4]) {
    lineThrough([x, 7.4], [x, 11.4]);
    stroke(1.1, fur);
  }
}

// ---- Letters of tape ----

/** Every strip of tape goes from one point to another on a grid 4 wide and 6 high: x and y, then x and y. */
const strips = {
  A: '06-20 46-20 14-34', B: '00-06 00-30 03-33 06-36 30-41 41-42 42-33 33-44 44-45 45-36',
  C: '40-00 00-06 06-46', D: '00-06 00-30 06-36 30-41 41-45 45-36', E: '00-06 00-40 03-33 06-46',
  F: '00-06 00-40 03-33', G: '40-00 00-06 06-46 46-43 43-23', H: '00-06 40-46 03-43', I: '20-26',
  J: '40-46 46-06 06-04', K: '00-06 40-03 13-46', L: '00-06 06-46', M: '06-00 00-23 23-40 40-46',
  N: '06-00 00-46 46-40', O: '00-40 40-46 46-06 06-00', P: '00-06 00-40 40-43 43-03',
  Q: '00-40 40-46 46-06 06-00 24-47', R: '00-06 00-40 40-43 43-03 23-46',
  S: '40-00 00-03 03-43 43-46 46-06', T: '00-40 20-26', U: '00-06 06-46 46-40', V: '00-26 26-40',
  W: '00-16 16-23 23-36 36-40', X: '00-46 40-06', Y: '00-23 40-23 23-26', Z: '00-40 40-06 06-46',
  0: '00-40 40-46 46-06 06-00', 1: '20-26 11-20', 2: '00-40 40-43 43-03 03-06 06-46',
  3: '00-40 40-46 46-06 03-43', 4: '00-03 03-43 40-46', 5: '40-00 00-03 03-43 43-46 46-06',
  6: '40-00 00-06 06-46 46-43 43-03', 7: '00-40 40-16', 8: '00-40 40-46 46-06 06-00 03-43',
  9: '43-03 03-00 00-40 40-46 46-06',
};

/**
 * A word in letters of tape, `h` high, its upper left corner at x and y. `sizeOf` can give each letter a size of its
 * own while it is being taped on, and 0 means that it isn't there yet.
 */
export function tape(word, x, y, h, sizeOf = () => 1, colour = ink) {
  const grid = h / 6;
  const torn = tornNumbers();
  for (const [i, letter] of [...word].entries()) {
    pen.save();
    growAround(x + 2 * grid, y + 3 * grid, sizeOf(i));
    for (const strip of strips[letter]?.split(' ') ?? []) {
      const [fromX, fromY, toX, toY] = strip.match(/\d/g).map(Number);
      stripOfTape([x + fromX * grid, y + fromY * grid], [x + toX * grid, y + toY * grid], 1.16 * grid, torn, colour);
    }
    pen.restore();
    x += (letter === ' ' ? 2.6 : 4) * grid + 1.75 * grid;
  }
}

/** Without the gap after its last letter. A space is narrower than a letter. */
function widthOfTape(word, h) {
  const spaces = word.split(' ').length - 1;
  return (5.75 * word.length - 1.4 * spaces - 1.75) * h / 6;
}

/** The same numbers between 0 and 1 for every word, or the torn ends would flicker. */
function tornNumbers() {
  let last = 7;
  return () => {
    last = last * 16807 % 2147483647;
    return last / 2147483647;
  };
}

/** One strip. It never lies quite straight, and both of its ends are torn. */
function stripOfTape(from, to, thick, torn, colour) {
  const [alongX, alongY] = [to[0] - from[0], to[1] - from[1]];
  const half = (Math.hypot(alongX, alongY) + 0.9 * thick) / 2;
  pen.save();
  pen.translate(...pointAt(from, to, 0.5));
  pen.rotate(Math.atan2(alongY, alongX) + (torn() - 0.5) * 0.045);
  const points = [[-half, -thick / 2], [half, -thick / 2]];
  for (let fifth = 1; fifth <= 5; fifth++) {
    points.push([half + (fifth % 2 ? -0.12 : 0.02) * thick * (1 + torn()), (fifth / 5 - 0.5) * thick]);
  }
  for (let fifth = 5; fifth >= 0; fifth--) {
    points.push([-half - (fifth % 2 ? -0.12 : 0.02) * thick * (1 + torn()), (fifth / 5 - 0.5) * thick]);
  }
  polygon(...points);
  fill(colour);
  pen.restore();
}

// ---- The date print of an old camera ----

/** The seven strokes of a sign, from one point to another: 1 wide, and 2 high. */
const strokes = {
  a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1],
};

const signStrokes = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  S: 'afgcd', E: 'afged', A: 'abcefg', R: 'eg', L: 'def', Y: 'bcdfg', C: 'afed',
};

/** Orange digits, `h` high. The text ends at `right`, and the gap after its last sign counts too. */
function digits(text, right, y, h) {
  const advance = sign => ({ '.': 0.12, ' ': 0.3 }[sign] ?? 0.54 + 0.26) * h;
  let x = right - [...text].reduce((sum, sign) => sum + advance(sign), 0);
  for (const sign of text) {
    if (sign === '.') disc(x - 0.08 * h, y + h, 0.085 * h, orange);
    for (const name of signStrokes[sign] ?? '') digitStroke(strokes[name], x, y, h);
    x += advance(sign);
  }
}

/** A little shorter than its side of the sign, so that the strokes don't touch. */
function digitStroke([fromX, fromY, toX, toY], x, y, h) {
  const shortX = (toX - fromX) * 0.06 * h;
  const shortY = (toY - fromY) * 0.06 * h;
  lineThrough(
    [x + fromX * 0.54 * h + shortX, y + fromY * h / 2 + shortY],
    [x + toX * 0.54 * h - shortX, y + toY * h / 2 - shortY],
  );
  stroke(0.15 * h, orange, 'butt');
}

// ---- The two keys ----

let keys = [];

/** Where the two keys of the last picture stand, for whoever presses them with a finger. */
export function drawnKeys() {
  return keys;
}

/**
 * A line of words with the two keys in it, written as ◀ and ▶. `pressed` is the key that is down, as in a run, and
 * `align` says what x is of the whole line: left, center or right.
 */
export function drawKeys(text, x, y, size, pressed, align) {
  const ways = { '◀': -1, '▶': 1 };
  const parts = text.split(/ *([◀▶]) */).filter(part => part);
  const widths = parts.map(part => ways[part] ? 74 : widthOf(part, size));
  const whole = widths.reduce((sum, w) => sum + w, 14 * (parts.length - 1));
  let left = x - whole * { left: 0, center: 0.5, right: 1 }[align];
  parts.forEach((part, i) => {
    if (ways[part]) arrowKey(left, y, ways[part], pressed === ways[part]);
    else words(part, left, y, size, white);
    left += widths[i] + 14;
  });
}

function arrowKey(left, y, way, pressed) {
  const top = pressed ? y + 7 : y;
  const x = left + 37;
  box(left, y - 52, 74, 76, 14);
  fill(ink);
  box(left + 6, top - 46, 62, 60, 10);
  fill(pressed ? red : white);
  polygon([x + 17 * way, top - 16], [x - 11 * way, top - 34], [x - 11 * way, top + 2]);
  fill(pressed ? white : ink);
  keys.push({ x, y: y - 14, way });
}

// ---- Words ----

function font(size) {
  return `800 ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
}

/** For thousands. */
export function withComma(number) {
  return number.toLocaleString('en-US');
}

function widthOf(text, size) {
  pen.font = font(size);
  return pen.measureText(text).width;
}

/** The size, or a smaller one if the words would be too wide. */
function fitting(text, size, width) {
  return size * Math.min(1, width / widthOf(text, size));
}

function words(text, x, y, size, colour, align = 'left') {
  pen.font = font(size);
  pen.textAlign = align;
  pen.fillStyle = colour;
  pen.fillText(text, x, y);
}

/** White with an edge in ink, because these may cross his white legs. */
function outlinedWords(text, x, y, size) {
  pen.font = font(size);
  pen.textAlign = 'center';
  pen.lineWidth = 0.2 * size;
  pen.strokeStyle = ink;
  pen.strokeText(text, x, y);
  words(text, x, y, size, white, 'center');
}

// ---- The pen ----
// Each of these starts a new path: circle, oval, box, lineThrough and polygon. Then it gets filled or stroked.

function circle(x, y, radius) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, 2 * Math.PI);
}

function oval(x, y, radiusX, radiusY) {
  pen.beginPath();
  pen.ellipse(x, y, radiusX, radiusY, 0, 0, 2 * Math.PI);
}

function box(x, y, w, h, radius = 0) {
  pen.beginPath();
  pen.roundRect(x, y, w, h, radius);
}

function lineThrough(start, ...points) {
  pen.beginPath();
  pen.moveTo(...start);
  for (const point of points) pen.lineTo(...point);
}

function polygon(...corners) {
  lineThrough(...corners);
  pen.closePath();
}

function fill(colour, opacity = 1) {
  pen.save();
  pen.globalAlpha *= opacity;
  pen.fillStyle = colour;
  pen.fill();
  pen.restore();
}

function stroke(width, colour, ends = 'round') {
  pen.lineWidth = width;
  pen.lineCap = ends;
  pen.strokeStyle = colour;
  pen.stroke();
}

/** Ink around a shape. Its inner half disappears when the shape is filled. */
function outline(width) {
  stroke(2 * width, ink);
}

function disc(x, y, radius, colour, opacity) {
  circle(x, y, radius);
  fill(colour, opacity);
}

function ring(x, y, radius, width, colour) {
  circle(x, y, radius);
  stroke(width, colour, 'butt');
}

/** Adds a straight piece with round ends to the path. */
function addBar([fromX, fromY], [toX, toY], w) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const quarter = Math.PI / 2;
  pen.moveTo(fromX + Math.cos(angle + quarter) * w / 2, fromY + Math.sin(angle + quarter) * w / 2);
  pen.arc(fromX, fromY, w / 2, angle + quarter, angle + 3 * quarter);
  pen.arc(toX, toY, w / 2, angle - quarter, angle + quarter);
  pen.closePath();
}

function turnAround(x, y, angle) {
  pen.translate(x, y);
  pen.rotate(angle);
  pen.translate(-x, -y);
}

function growAround(x, y, size) {
  pen.translate(x, y);
  pen.scale(size, size);
  pen.translate(-x, -y);
}

// ---- Places between two others ----

function between(from, to, part) {
  return from + (to - from) * part;
}

function pointAt([fromX, fromY], [toX, toY], part) {
  return [between(fromX, toX, part), between(fromY, toY, part)];
}

function around({ x, y }, angle, radius) {
  return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
}

// ---- The curves everything moves by ----

/** How much of the time from start to end is over, held between 0 and 1. */
function share(time, start, end) {
  return Math.min(Math.max((time - start) / (end - start), 0), 1);
}

/** Fast, then gently. */
function arrive(time, start, end) {
  return 1 - (1 - share(time, start, end)) ** 3;
}

/** A little too far, and back. */
function overshoot(time, start, end, strength) {
  const missing = share(time, start, end) - 1;
  return 1 + (strength + 1) * missing ** 3 + strength * missing ** 2;
}

/** Gently away, and gently there. */
function glide(time, start, end) {
  const part = share(time, start, end);
  return part ** 2 * (3 - 2 * part);
}

/** All at once, then it dies away. */
function fade(time, length) {
  return time < 0 || time >= length ? 0 : (1 - time / length) ** 3;
}

/** There and back. */
function swell(time, length) {
  return time <= 0 || time >= length ? 0 : Math.sin(Math.PI * time / length);
}

// ---- The sounds ----
// Lengths and starts are in seconds from the moment a sound is played, pitches in Hz.

/** The browser's sound, the way out of it, and a piece of noise. Nothing until it has been made. */
let speakers;

/**
 * The first call makes the sound, which takes a tenth of a second. A browser plays it only after somebody has pressed a
 * key, so call this again at every key. Without sound the game goes on.
 */
export async function wakeSound() {
  try {
    speakers ??= newSpeakers();
    await speakers.context.resume();
  } catch {
    // No sound, or not yet. The next key tries again.
  }
}

function newSpeakers() {
  const context = new AudioContext();
  const out = context.createDynamicsCompressor();
  out.threshold.value = -8;

  // The shutter on top of everything else would go over 1, and then speakers crackle.
  const quieter = context.createGain();
  quieter.gain.value = 0.8;
  out.connect(quieter);
  quieter.connect(context.destination);

  // Longer than any hiss.
  const noise = context.createBuffer(1, Math.ceil(0.2 * context.sampleRate), context.sampleRate);
  const torn = tornNumbers();
  noise.getChannelData(0).forEach((_, i, samples) => { samples[i] = 2 * torn() - 1; });
  return { context, out, noise };
}

/** Plays one of the sounds right now and says whether it could. Nothing is kept for later. */
export function play(name, ...given) {
  if (speakers?.context.state !== 'running') return false;
  try {
    sounds[name](...given);
    return true;
  } catch {
    // Nobody should lose a run because of a sound.
    return false;
  }
}

/** Eight bars: the low note, the chord, and the tune with a note for each beat. */
const waltz = [
  [131, [392, 523], [659, 784, 1047]],
  [123, [392, 587], [988, 784, 587]],
  [175, [440, 523], [880, 698, 880]],
  [131, [392, 523], [784, 659, 523]],
  [98, [392, 494], [587, 698, 988]],
  [147, [440, 587], [880, 698, 587]],
  [131, [392, 523], [784, 659, 1047]],
  [98, [349, 494], [587, 494, 784]],
];

/** `slower` is how many times as long everything of the game takes: 1, or more with "Slower". */
const sounds = {
  /** One bar for each shot, so that it always lands on "three". */
  bar(number, slower, lastTenSeconds) {
    const [low, chord, tune] = waltz[number % waltz.length];
    const higher = lastTenSeconds ? 1.1225 : 1;
    note(0, low * higher, 0.3, 'triangle', 0.36);
    tune.forEach((pitch, beat) => {
      const start = beat * numbers.wait / 2 * slower;
      if (beat) for (const part of chord) note(start, part * higher, 0.16, 'triangle', 0.12);
      note(start, pitch * higher, 0.34, 'sine', 0.17);
      note(start, pitch * higher * 3, 0.1, 'sine', 0.03);
      if (lastTenSeconds) hiss(start, 0.03, 'highpass', 6000, 0.7, 0.05);
    });
  },

  /** His flash charges up. */
  warn(slower) {
    note(0, 1800, 0.015, 'square', 0.06);
    const length = numbers.wait * slower;
    const { loudness, from, to } = oscillator(0, 1400, 5600, length, 'sine');
    loudness.setValueAtTime(0.011, from);
    loudness.linearRampToValueAtTime(0.045, to - 0.02);
    loudness.linearRampToValueAtTime(0, to);
  },

  /** The shutter. */
  shot() {
    hiss(0, 0.006, 'highpass', 3000, 0.7, 0.22);
    hiss(0.045, 0.006, 'highpass', 3000, 0.7, 0.16);
    hiss(0, 0.09, 'bandpass', 1100, 0.7, 0.44);
    tone(0, 120, 42, 0.16, 'sine', 0.28);
  },

  /** Paper, and two notes. `slower` also counts how long this READ lasts compared with the first one. */
  read(slower) {
    hiss(0.2 * slower, 0.14, 'bandpass', 2600, 0.8, 0.24, 900);
    note(0.42 * slower, 523, 0.12, 'triangle', 0.27);
    note(0.54 * slower, 784, 0.3, 'triangle', 0.27);
  },

  /** You got away. `surprise` is how little he expected it, from 0 to 1. */
  away(surprise) {
    const pitches = surprise > 0.5 ? [587, 880, 1175] : [587, 880];
    pitches.forEach((pitch, i) => note(0.02 + 0.08 * i, pitch, 0.1 + 0.05 * i, 'triangle', 0.2));
  },

  /** His picture shows nobody. */
  unread() {
    tone(0.12, 311, 294, 0.16, 'triangle', 0.18);
    tone(0.3, 233, 196, 0.32, 'triangle', 0.18);
  },

  /** He gives up. */
  click() {
    tone(0, 5600, 300, 0.12, 'sine', 0.02);
    hiss(0, 0.014, 'bandpass', 2400, 1, 1.1);
    tone(0, 330, 190, 0.035, 'triangle', 0.14);
  },

  /** You stop and hold something up. */
  rustle() {
    hiss(0, 0.09, 'bandpass', 3800, 0.9, 0.13, 2200);
  },

  /** You turn. */
  scuff() {
    hiss(0, 0.06, 'bandpass', 900, 0.8, 0.18, 500);
  },

  /** A digit of the count. */
  count(digit) {
    const pitch = digit === 1 ? 784 : 523;
    note(0, pitch, 0.3, 'sine', 0.16);
    note(0, 2 * pitch, 0.15, 'sine', 0.06);
  },

  /** The points run up, from 0 to 1. */
  tick(part) {
    note(0, 700 + 500 * part, 0.03, 'square', 0.035);
  },

  /** A letter gets taped on. */
  strip() {
    hiss(0, 0.05, 'bandpass', 1900, 1.2, 0.5, 3200);
  },

  /** A part of the name goes on. */
  rung(number) {
    note(0, [523, 659][number], 0.4, 'triangle', 0.2);
  },

  win() {
    [523, 659, 784, 1047].forEach((pitch, i) => note(0.13 * i, pitch, i < 3 ? 0.16 : 0.6, 'triangle', 0.13));
  },
};

/** A tone that keeps its pitch. */
function note(start, pitch, length, shape, loud) {
  tone(start, pitch, pitch, length, shape, loud);
}

function tone(start, fromPitch, toPitch, length, shape, loud) {
  const { loudness, from, to } = oscillator(start, fromPitch, toPitch, length, shape);
  slide(loudness, loud, 0.0001, from, to);
}

/** A tone without a loudness yet. */
function oscillator(start, fromPitch, toPitch, length, shape) {
  const source = speakers.context.createOscillator();
  source.type = shape;
  const heard = letHear(source, source, start, length);
  slide(source.frequency, fromPitch, toPitch, heard.from, heard.to);
  return heard;
}

/** White noise through a filter. */
function hiss(start, length, kind, fromPitch, sharpness, loud, toPitch = fromPitch) {
  const { context, noise } = speakers;
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = kind;
  filter.Q.value = sharpness;
  source.connect(filter);
  const { loudness, from, to } = letHear(source, filter, start, length);
  slide(filter.frequency, fromPitch, toPitch, from, to);
  slide(loudness, loud, 0.0001, from, to);
}

/** Starts and stops the source. What comes out of `last` goes to the speakers, as loud as somebody still has to say. */
function letHear(source, last, start, length) {
  const { context, out } = speakers;
  const from = context.currentTime + start;
  const to = from + length;
  const volume = context.createGain();
  last.connect(volume);
  volume.connect(out);
  source.start(from);
  source.stop(to);
  return { loudness: volume.gain, from, to };
}

/** In equal steps for the ear. */
function slide(value, first, last, from, to) {
  value.setValueAtTime(first, from);
  value.exponentialRampToValueAtTime(last, to);
}
