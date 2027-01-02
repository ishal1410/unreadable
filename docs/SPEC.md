# UNREADABLE: what has to be true when it is done

This spec says what gets built, what stays out, and how each part is checked. The idea, a prototype, the recorded runs and pieces, the numbers the tests compare with and this spec were made before the repo, with Claude Code outside Rider. What you read here is the public version, written again in the first session in JetBrains Air, without the private notes.

- "He" is the camera. "The line" is the people waiting. "The entrant" is the person who enters the contest.
- G, P, C or M with a number is something the contest asks for (section 11). S with a number is something that has to be true in the finished game (section 2).
- "The prototype" is the playable test version from before the repo. A number marked "prototype" was measured there, and nothing in this repo can show it.
- A limit without a source was set by this spec.
- Who decided what stands in [DECISIONS.md](../DECISIONS.md). "Row f" means the row with that name there.

## In short

1. One web page has two windows, the player's and the line's. C# works out everything the game says about the player. JavaScript draws, plays the sounds and keeps the day's list.
2. The build has the show that runs by itself, the 45-second run, the line's view with his guess, the card with the replay, three letters, today's board, the staff page, three nights, the switches "Slower" and "Less motion", and play without a network.
3. It has no turn in which the next in line shoots and no view with both sides next to each other. Some smaller things stay out too (section 3).
4. The code is written new, in Rider, with every agent session in Air, from the first commit on. The prototype is the pattern: its design comes over, its code doesn't. Some data comes over too: forty recorded runs for the tests, three recorded pieces for the show, and the numbers and sentences the checks compare with.
5. Those forty runs test the rules. They noticed all 73 faults that were put into the prototype's rules on purpose. In C# they noticed 62 of 94, and small tests next to them 25 more (session 04). Of 101 faults in and around the card they noticed 70, the second count 27 more and small tests 3 more (session 05). What the texts claim about the rules has tests of its own, and they noticed 31 of 31 (session 06). The page plays the forty once more through the six calls, and its checks noticed 47 of 47 faults on the way from C# to JavaScript (session 07). The checks of the drawing noticed 25 of 25 (session 08), and those of a run 70 of 70 (session 09). The checks of the second window and the look back noticed 65 of 65 (session 10), those of the show, the nights and "Less motion" 80 of 80 (session 11), and those of the card and the replay 87 of 87 (session 12).
6. One list on the PC does three jobs: the board, the count of visitors and the eight-hour log. There is no server, and nothing is sent to anybody.
7. Building alone can't close the entrant's own part (G11), the film (G9, C5), or what only people who have never seen the game can show (M4, C3).
8. An almost empty page comes first: one call into C#, on the public link, then without a network. If that fails, this spec is wrong at its root.
9. Nobody has shown yet that he reads people better than luck would, or that people play again. The mark to reach, in ten runs by people who have never seen the game: about 130 pictures (prototype, from robots with the habits of the 52 people in G14), at least 64 of them sharp, and one player in three who starts a second run. So far there are two runs under the current rules, both the entrant's (prototype). 16 of their 27 pictures were sharp, and luck gets 9.

## Assumptions

| This spec assumes | If that is wrong |
|---|---|
| The prototype's rules and look are final | This spec changes first, and the forty runs get recorded again |
| The .NET SDK 10.0.404 that comes with Rider 2026.3.2 can build everything | Microsoft's own installer, 218 MB |
| A stand is one Windows PC with Chrome, two wide screens, a keyboard and speakers. Visitors get no mouse | Other set-ups need a test of their own |
| There is a second screen for the film and the eight hours | Two windows on one screen. M7 still holds, because the contest asks for a list that "can be displayed on a separate monitor". The film gets weaker |
| The repo is called `unreadable`, so the page is at `https://<name>.github.io/unreadable/` | Any other name works, because no path in the page names it |

## 1. Objective

An aim trainer turned around: you are the target. For 45 seconds a camera on three legs learns how you move and calls its shots before you move. You want to stay blurry.

**The problem.** The contest wants a game that helps "entertain fans at event booths" and "keep the booth line moving". At a stand one fan plays and the others wait. From the GDC booth where last year's winning booth game was shown, Cloud9 reports "175+ Demo Interactions" and "89K+ Total Booth Impressions" ([case study]). Both are quoted as printed. No ratio is made out of them, because the page doesn't explain "impressions".

**The answer.** The line knows more than the player. It sees his guess 0.9 seconds before the shot lands.

| For whom | It works when |
|---|---|
| A fan | "I pressed a key and was playing. After 45 seconds I know what gave me away, and I want to try something else." |
| Somebody in line | "I saw it coming, and the player didn't." |
| Staff | "I opened it in the morning. One click takes a name off. I didn't touch it otherwise." |
| A judge alone at a laptop | Within 40 seconds of the first key press the judge has seen that the picture stood there before the player did. A robot that picks at random after half a second is READ for the first time after 20 seconds in the middle case, and within 37 for nine of ten. Both count from the first key press |

Whether it is fun is open. So far only the entrant and a robot have played the prototype. This spec can make the entry complete, but it can't make it fun.

## 2. What it does

### The look

The entrant chose and locked the look on December 27, 2026. Its name is "Stay Blurry". You are Bigfoot in a pink forest, and he is a white camera that got up on three legs. After all these years he wants one sharp picture of you. A sharp one is a READ and carries the words "0.9 SEC EARLY". In a blurry one he missed you. The forest is green during the test shots and orange in the last ten seconds.

One thing is no longer as it was locked. On the title you walk to the left and back again, and on the way back your legs ran backwards. The entrant wants that fixed (January 1, 2027), so your legs run forwards in both directions.

There are three nights. In the woods the forest is pines, and a Bigfoot who stops holds up two twigs and pretends to be a tree. In the stands it is fans with both hands up, and Bigfoot comes as a fan. In the code it is indented lines, and Bigfoot comes as a developer.

Everything is drawn and played by the page's own code.

### How a run goes

1. ◀ and ▶ run, letting go stops. The forest has no ends.
2. He warns you, and 0.9 seconds later the shot lands. By then you have run on, stopped or turned back. These are the three places, seen from where you were at the warning.
3. At the warning he gives each place a chance. He has 16 simple ideas about you, for example what you do most, what you do after a READ, the same as some shots ago, or your rhythm on the keys. He trusts each one as far as it has been right about you.
4. He takes a picture when one place has at least half the chances. Each time he doesn't, he asks for a little less, down to 36 in 100, and after five shots without a picture he takes one at his best guess.
5. READ means that he took a picture and you stand in it. It pays nothing. Every other shot pays, even when he took no picture: the less he expected you where you are, the more. One chance in three gives 100 points, one in ten 210, nine in ten 10.
6. The first five shots are test shots. They show you how it works and pay nothing. After them he still gives each place one chance in three, whatever you did. From then on he also compares you with what you did in them. The other 28 count.
7. The last word on the card goes by points: READ below 2,000, UNREADABLE from 2,600, UNREAD between them.
8. He forgets you between runs.

### From one visitor to the next

| Screen | Player's window | Line's window | Goes on |
|---|---|---|---|
| **Show,** nobody there | Title 6 s, a piece of a run seen from the line's side, the board 8 s if anybody is on it, HOLD STILL 4 s, when he turns to the hall for a picture. Then the next night | The same, with "Who's next?" | An arrow key, a click, a touch |
| **3, 2, 1** | You can already run. "Test shots. Get out of the picture!" | The count | By itself |
| **Run** | 5 test shots, 28 that count. About 52 s on the wall (prototype) | His guess before each shot, how often he is right, "Best today: KIM 2,924" | By itself. After 15 s without a key comes the show, and the run is not listed |
| **Card** | Last word, points, photos, three sentences, two buttons | The same card, "Who's next?" | ◀ letters. ▶ replay. 25 s untouched, or 90 s in all: letters |
| **Replay** | Your run from the line's side | Keeps the card | Any key: back to the card |
| **Letters** | Run to a letter, hold still, it's on | The letters appear one by one | The third letter. 8 s untouched: no name |
| **Board** | Today's nine and you | The same | ◀ or ▶ after 1 s: next run, from a clean start (S6). 10 s: show |
| **Staff page** | F2 held for a second, or `?staff` in the address. During a run it waits for the card | The show goes on | F2, or 30 s untouched |

With letters and board one visitor takes about 80 seconds, so about 45 an hour. That is added up from the times above and not measured.

Two changes to this table wait for the entrant's yes (rows f and g). The card's left button would say "On to the board". The line's window would keep the board up until the last test shot has landed, if anybody hangs there, and ask "Who's next?" from the board on and no longer on the card. Until then the button says "On to the code" or "Back to the stands", and letters and board come on the way.

### What must be true

"Rules" is `dotnet test`. "Page" is the page testing itself at `?check`. "Hand" is looked at or measured before each release.

| | What must be true | For | Shown by |
|---|---|---|---|
| S1 | The two arrow keys are enough for every screen a visitor sees. Mouse and finger work too: the half of the picture decides, but a click or a touch on a drawn key is that key, wherever it stands. The last key pressed wins | M1, M4 | Page |
| S2 | Before a shot lands, nothing in the player's picture or sound depends on what he expects. In the line's picture it does | C4, P5 | Page |
| S3 | READ means that he took the picture and you stand in it. The photo is drawn exactly as wide as the range that counts. A test shot never reads you | C4 | Rules, page |
| S4 | At the first READ of a run the same 0.9 seconds come once more from the line's side, with his picture standing there before you. The line's window waits for the shot along with you | C4, C5 | Page |
| S5 | Every word and number about you is what you did. "Confirmed" stands only where a habit beats luck, otherwise it is his hunch. That includes the count in "you ran like clockwork", which no test of the prototype covers | C2 | Rules, page |
| S6 | When the show is back, and when a run starts from the board, nothing of the last visitor is left: points, letters, habits, both switches. Every run starts the same way, and there is no shorter start for somebody who plays twice | M2 | Page |
| S7 | The line's window joins at any moment, shows the same run, is back at the show 3 s after the player's window is gone, and follows the next run | M5, M7 | Page |
| S8 | Keys work whichever of the two windows was clicked last | M5 | Page |
| S9 | After a reload in the middle of anything the show is back and today's board is complete | M5, M7 | Page |
| S10 | After one visit with a network everything works without one. The page asks only for its own files and sends nothing to anybody | M5, M7, G6 | Page, hand |
| S11 | If the browser can't save, the game goes on and the staff page says since when | M5 | Page |
| S12 | The screens don't go dark while nobody plays. The browser has a request for that, on https and only while the page is visible ([wake lock]) | M5 | Hand |
| S13 | Three nights: woods, stands, code. None changes what has to be read in a run. No company's name or logo is on any screen | M10, G9, G13 | Page |
| S14 | "Slower" and "Less motion" can be reached on the title and in the show with a click, a finger, or Tab and Space. For a stand without a mouse both are on the staff page too, for the next visitor. The system's own setting for less motion counts from the first frame | M4 | Page |
| S15 | No word leaves its button or the picture at 1280x720, 1366x633, 1536x703, 1920x945, 2560x1080 and 844x390. At 1280x720 no word is smaller than 24 px, except the orange digits and what is written on the small photos | C2, M4 | Page |
| S16 | On the PC it is built on, at 1280x720 with both windows open, 99 of 100 frames come within 20 ms in each window, and none takes longer than 50 ms between the count and the card. That PC is quicker than an ordinary laptop (i7-13700H, RTX 4060), so the same is measured with the processor slowed to half and to a quarter: at least 56 and 50 frames a second. The prototype had 56 to 59, and 54 | M2, M5, G4 | Hand |
| S17 | On a first visit at 10 Mbit/s the title is there after 1 s, and the game is ready after 5 s. A key pressed too early starts the count as soon as it can. If C# can't start, one sentence says which browsers work | P4, G4 | Hand |
| S18 | Nothing flashes across the full screen faster than three times a second | M4 | Hand |
| S19 | A run takes at most 60 s on the wall, without the 3, 2, 1 and without "Slower". The look back of S4 is in it | M3 | Rules, page |

### Letters, board, staff page

**Letters.** A tap moves one letter, a key held for 0.3 s runs 12 letters a second, and the strip goes round. Let go, and the ring closes in 0.9 s, or 1.3 s with "Slower". Then the letter is on. The ring starts only after you have moved, so nobody gets MMM by standing around. Space, Enter, the letter on a keyboard, a click or a touch put a letter on at once. ✕ takes one off. A short list of words is refused: "Three other letters." The letters are empty at the start every time (S6).

**Board**

- A day runs from 5 in the morning to 5 in the morning.
- There are nine places. Each set of letters hangs once, with its best run. More points come first. With equal points, who was first stays ahead.
- The black bar is always the last run, with its place: "67th of 143".
- The place counts players, not runs: one more than the others whose best is at least as good. Nobody stands behind their own run. A run without letters counts as a player of its own.
- The number in front of a name counts the same way, so there can be gaps: 4, 6, 7 (row e).
- A run without letters takes none of the nine places. The bar shows the year instead, and 1970 on the code night.
- The photo is the sharpest he got of you. A blurry one means he never got you.
- A name taken off by staff is gone from both windows at once and can't be used again that day. The run still counts and shows the year. "Put it back" undoes it.
- "Slower" runs hang on the same board (row e).
- The robot has a list of its own, so a night of testing never hangs on a stand's board.

**Staff page.** It has real HTML buttons, so a keyboard and a screen reader reach them. It shows how many runs there were, how many people played again, the build, "Ready without a network" or "Not yet", whether the last run had a network, and trouble with the time it began. Each name can be taken off or put back with one click. The nights are woods, stands and code, and one is always on. "Slower" and "Less motion" can be set for the next visitor. It says whether the line's window is there, and has a button that opens it. "Save the list" puts every day in one file. There is no password, because nothing on the page is final.

### One finished run in the list

The board, the staff page, the saved file and the eight-hour log all read this. It stays in the browser of that PC.

| Field | What it holds |
|---|---|
| `at` | Date and time |
| `build` | The first seven characters of the commit. The staff page shows them too, so everybody can see which build the link, the film and the log belong to (G4). Without a network the page reads them from the name of its offline store |
| `letters`, `points`, `sharp`, `taken` | The three letters, the points, how many pictures were sharp, how many he took |
| `photo` | The picture that hangs on the board: pose, direction, face |
| `again` | Whether the run before this one has the same three letters. Whoever comes back later isn't counted |
| `slower`, `robot` | Whether "Slower" was on, whether the robot played |
| `network` | At the start of a run the page asks for `service-worker.js`, with `cache: 'no-store'`. The offline copy doesn't hold that file and the browser may not answer from its own memory, so an answer can only come from the network. The browser's own `navigator.onLine` is "inherently unreliable" ([online]) |
| `pictures`, `late`, `slowest` | Frames drawn from the count to the card, how many came more than 20 ms after the one before, and the longest gap in ms |
| `memory`, `errors` | MB, C#'s own and what the browser tells. Page errors since the page was opened |
| `left` | How many things of the last visitor the robot still found at the start of this run. Nobody looks in a person's run, so there it is empty |
| `line` | `pictures`, `late`, `slowest`, `memory` and `errors` once more, from the line's window. Empty if that window was silent |

## 3. What stays out

| What | Why it can go |
|---|---|
| A turn in which the next in line shoots | Row "turn" |
| A view with both sides next to each other | Row a |
| Sound buttons on the staff page | The PC has volume keys |
| A setting for a TV that cuts the edges off | A TV has that setting itself, and all new words lie 5% inside |
| A button that starts a new board | Names come off one by one, and the day ends by itself |
| A key held down to change the night | The staff page has the nights |
| Two small jokes, one for Shift pressed twice and one in the front row of the stands | Extras. The first one would come back first |
| Turning the picture on a phone held upright | The contest doesn't ask for phones. It still plays there, only small |
| Today's pictures on the title | It would change the locked look |
| Reporting each run to a server | Row c |
| An `.air` folder | Nothing would use it |
| Letters that are still on for a second run, and a shorter count | Row d |
| "He never dared to take your picture." on the card | It can't come up. After five shots without a picture he always takes one |
| Gamepads, QR codes, accounts, an online board, other languages | Nobody asks for them |

The replay and HOLD STILL stay in although no line needs them by itself. They belong to the look the entrant locked.

## 4. Parts and their order

| Part | Brings | After | For | Built with |
|---|---|---|---|---|
| `start` | A solution made in Rider, one call from the page into C#, live on the link, then with the network cut. A breakpoint is tried | | G3, G5, G6, P1, P2, M9 | Rider, Air |
| `rules` | The rules and the card in C#, with the forty runs green | `start` | M3, M6 | Air, Rider's tests and debugger |
| `run` | The run from both sides, with sound | `rules` | M8, P5, C4 | Air |
| `loop` | Show, count, card, replay, nights, switches, mouse and touch | `run` | M1, M4, M10 | Air |
| `board` | Letters, the day's list, the board in both windows | `loop` | M7 | Junie: the list and its rules. Air: the pictures |
| `stand` | Staff page, offline copy, awake screens, trouble shown | `board` | M5 | Air |
| `proof` | The robot, eight hours, both real screens | `stand` | M2, G4 | Air |
| `entry` | README, METHODOLOGY, AI_SHOWCASE, DECISIONS, film, Devpost | `proof` | G7 to G11, G16, P3, C3, C5 | The entrant, Air |

Every part brings its own checks. `proof` only adds what needs hours or a second screen. A complete version is handed in by January 5, 2027, 2:00 PM Eastern, a week before the contest closes. After that only faults get fixed.

## 5. Technique

| | Choice | Why |
|---|---|---|
| Rules | C# on .NET 10, a plain library without packages | Support for .NET 9 ended on November 10, 2026 ([policy]) |
| C# in the browser | Project type `Microsoft.NET.Sdk.WebAssembly` | JavaScript can call C# without Blazor ([interop]). The build fetches three Microsoft packages for it. A visitor should load about 2 MB once, which is an estimate |
| Page | One canvas, HTML for the buttons and the staff page, plain JavaScript modules | They need no framework, no npm and no build step of their own |
| Two windows | `BroadcastChannel` ([channel]) | It needs the same browser and the same address, but no network. The player's window decides. The line's window plays the same keys through its own copy of the rules |
| Memory | `localStorage`, one entry for each day | It stays on the PC |
| Offline | Microsoft's service worker file (MIT) with one change: it works out its base from its own address | The same build then runs on GitHub, on a stand and in a test. It does so since session 03 |
| Tests | xUnit for C#, the page's own `?check` for the rest | The runs show in Rider's test window |
| Home | GitHub Pages. A push only tests. The page is published by hand, through GitHub Actions on `ubuntu-24.04` | Link, film and log show one build, and no stray push changes the page after January 12. That machine has .NET 10.0.404 and Chrome ([runner]) |
| Browsers | The current Chrome, Edge, Firefox and Safari. A stand uses Chrome | |
| Tools | Rider 2026.3.2, JetBrains Air with Claude Code, Junie | |

The settings all projects share are in `Directory.Build.props`. `Web` also needs `AllowUnsafeBlocks`, because the tool that writes the calls asks for it, and `CompressionEnabled` set to `false`, because GitHub Pages compresses by itself.

**Who does what.** The page never works out anything about the player. It shows, counts and puts into words what C# has reported.

| C# in `Rules` | JavaScript in `Web/wwwroot` |
|---|---|
| Time, legs, places, warning, shot, points | Keys, mouse, finger, and the clock that asks for steps |
| What he expects and what he learns | Pictures, motion, sound, the words during a run |
| The last word, the habits, the card's sentences | What comes after what, the day's list, the two windows, the staff page |

**The six calls** are the only border between the two.

| Call | Gives back |
|---|---|
| `double[] Constants()` | Seconds from warning to shot, half the photo's width, running speed, length of a run, number of test shots, the two marks for the last word, the first pause |
| `int NewRun(double startsAt)` | The run's number. A page keeps several: player, show, look back, replay |
| `double[] Step(int run, int key)` | 9 numbers: what happened, time, place, speed, direction, points, pause left, next warning, over |
| `double[] Shot(int run)` | 22 numbers about the current or last shot, asked for only after a warning or a shot |
| `string[] Card(int run)` | Last word, points, sharp, taken, and the card's three sentences |
| `void Drop(int run)` | C# forgets the run. Its number is never given again |

"What happened" is 0 for nothing, 1 for a warning, 2 when you are in his picture, 3 when you are not, 4 for no picture, 5 when the run is over. Whether a hit was only a test shot stands in `Shot`.

## 6. Commands

PowerShell, from the root of the repo. Rider brings the SDK along. Without Rider it is Microsoft's .NET 10 SDK, 10.0.404 or newer.

```powershell
dotnet --version                              # 10.0.404
dotnet build                                  # 0 Warning(s), 0 Error(s)
dotnet test                                   # forty runs, the card, the claims
dotnet format --verify-no-changes             # layout of the C# code
dotnet run --project Web                      # the page while working on it
dotnet publish Web -c Release "-p:ServiceWorkerAssetsManifestVersion=$(git rev-parse --short=7 HEAD)"
python -m http.server 8420 --bind 127.0.0.1 -d Web/bin/Release/net10.0/publish/wwwroot
```

The last line serves what GitHub will serve, at `http://127.0.0.1:8420/`. Offline play works only in the published version.

| Address | What |
|---|---|
| `/` | The game |
| `/?line` | The line's window |
| `/?staff` | Opens on the staff page, so a judge can look at it |
| `/?night=home`, `cloud9` or `jetbrains` | One night only: woods, stands or code. For tests and the film |
| `/?check` | The page tests itself and writes how many checks passed |
| `/?check&moment=37,1307,line,cloud9` | One picture of a recorded run, for comparing by eye: which of the forty, up to which step, whose side, which night |
| `/?robot` | A robot plays with the two arrow keys, through every screen |

## 7. Files

This is the finished repo. Most of it doesn't exist yet.

```text
Unreadable.slnx              made by Rider
global.json                  .NET SDK 10.0.404, newer versions allowed
Directory.Build.props        net10.0, nullable on, warnings are errors, no language data
.gitignore                   short on purpose. Microsoft's own list leaves out .idea, and with it P2
Rules/                       C#: the game without a picture
  Run.cs                     time, legs, warning, shot, points
  Reader.cs                  how he reads you
  Card.cs                    last word, habits, sentences
Web/
  Calls.cs                   the six calls
  Program.cs                 one line, return; because an empty program doesn't compile
  Properties/launchSettings.json
  wwwroot/
    index.html               the stage, the buttons, the staff page
    rules.js                 starts C#, turns its numbers into what the drawing reads
    game.js                  keys, clock, what comes after what, the two windows
    look.js                  everything drawn and every sound
    board.js                 the day's list and who hangs on the board (Junie)
    check.js                 the checks and the robot, loaded only at ?check and ?robot
    service-worker.js, service-worker.published.js
    THIRD-PARTY-NOTICES.txt  the MIT text for Microsoft's two files and for .NET, which the page carries
Tests/                       xUnit
  golden.json                the forty recorded runs. Each build copies them into the page for ?check
  GoldenTests.cs  CardTests.cs  SecondCount.cs  ClaimTests.cs
docs/
  SPEC.md                    this file
  pictures/                  for README and AI_SHOWCASE
  sessions/01.md ...         one per session: the prompt word for word, what came out, the real moments
  eight-hours.json           the log as it came out
.github/workflows/pages.yml  every push: test, build, check. Put online only when started by hand
.idea/  .junie/              written by Rider and Junie
AGENTS.md                    the rules every session follows. Claude and Junie both read it
README.md  METHODOLOGY.md  AI_SHOWCASE.md  DECISIONS.md  LICENSE
```

## 8. Code style

People and machines will read this repo. The prototype is written as tightly as it goes, and that doesn't come over.

- One thought per line, 120 characters at most.
- Names are the plain words of the game: warning, shot, picture, place, letters.
- A comment says why, never what.
- A number that the rules own is never typed again in JavaScript. It comes from `Constants()`.
- `Rules` has no package, no clock and no dice. Warnings are errors.
- Sums in the rules are added from left to right, in the prototype's order. In two of the forty runs a tie hangs on the last digit.

## 9. Tests

| | What | Where | When |
|---|---|---|---|
| Forty runs | What every step reports, 13 numbers for each of 33 shots, and the card, compared to six decimals | `Tests` | Every commit |
| What the forty can't show | His chances to the last digit, the borders between stop, late and near, a start before 0, the end of a pause and of a run | `Tests` | Every commit |
| Card | Robots with many habits. Each sentence is counted again from what they did, and every kind of sentence turns up | `Tests` | Every commit |
| Claims | What the page or a text says about the rules, each with a test: a fixed pattern ends on READ. Somebody who picks at random ends on READ in 2 of 100 runs at most. Such a player is in one picture of three, or in four of ten after half a second to react. Pressing any key without looking pays no less than picking at random after half a second. A run ends within 60 s. The name of each test in `ClaimTests.cs` is the claim | `Tests` | Every commit |
| The same forty runs through the six calls | The logarithm may differ from one machine to the next. In Chrome, Edge, Firefox and WebKit on the PC it is built on they come out the same, and so they do on GitHub's Linux machine (session 07) | `?check` | Every release |
| The six calls themselves | The numbers of a run and its shots fit together in every step. Four runs in turn come out the same as one by one. A dropped run takes no more steps, and hundreds of runs don't take more and more memory | `?check` | Every release |
| S1 to S15 as marked | On a canvas that writes down what it is asked to draw, with the line's window and other window sizes in frames. So far the width of his photo (S3, session 08), and on the page itself in a frame, with real key events, a clock of their own and sound that writes down what it is asked to play: S2 for picture, sound and HTML, S3 and S5 for each shot of three runs, and S19 (session 09). With the line's window in a second frame, and a channel between the two that the checks hold in their hands: S4, S7 and S8 (session 10). On all three nights: S2 once more, S13 and S14 (session 11) | `?check` | Every release |
| A hundred runs in a row | Every one starts from the same state, whether it comes from the show or from the board | `?check` | Every release |
| Every file of the offline list | It is there and has the fingerprint given there. With one wrong file nothing is stored | `?check` | Every release |
| S10, S16, S17, S18 | Server stopped, a timer, a slowed line, the brightness of a filmed run | By hand, on the published page | Every release |
| S12 | Half an hour alone, with the PC set to go dark after five minutes | By hand | Once |
| Eight hours | See below | On the PC of the film | Once, and again after a fault |

- **How many tests are enough?** A check counts once it has noticed a fault that was put in on purpose. The forty runs noticed 73 of 73 in the prototype's rules, and the page's own tests 19 of 19.
- **The browser tests need no package.** GitHub's machine has Chrome, and the workflow waits there for the result of `?check`.
- **Nothing red goes online,** and nothing goes online by itself.

**How to read `Tests/golden.json`.** The players are robots with invented habits. Each of the forty runs has five entries:

| Entry | What it holds |
|---|---|
| `who` | Which robot played |
| `keys` | `[step, key]`: from that step on the key is down. A step is 1/120 s. The key is -1 for left, 1 for right, 0 for none |
| `said` | `[step, what]`, counted from 1: `flash` is a warning, `hit` means you are in his picture, `dodge` you aren't, `click` he took none, `over` the end |
| `beats` | The 33 shots with 13 values each: time, moving or not, his guess, sure or not, the chance for on, stop and back, the middle of the photo, where you end, the place, what you did, hit or not, points |
| `card` | What the card has to say at the end |

**The eight hours (M2, M5).** The robot plays on both screens, sound on, with the network off from the first run to the last. It starts four of five runs from the board, as at a stand with a line. After every fifth it walks away until the show is back. Chrome runs with `--enable-precise-memory-info`. Otherwise it rounds the memory to steps of about 6%, never says less than 10 MB, and looks only every 20 minutes ([memory]). The log has passed when this holds in both windows:

1. The list covers 8 hours without a gap of more than 3 minutes, all from one `build`, all without a network, and `line` is never missing. That is about 400 runs.
2. `errors` is 0 to the end, and `left` is 0 in every run.
3. The last hour is as quick as the first: 99 of 100 frames within 20 ms in both.
4. Memory in the last hour is at most 10% above the first hour.

The log is published as it came out. If a point fails, the fault gets fixed and the night is done again. From the day the board exists the robot plays every night on whatever is there, because a leak shows only after hours.

## 10. Boundaries

What a session always does, what it asks the entrant first, and what it never does stands in [AGENTS.md](../AGENTS.md).

## 11. Every line, and when it is met

What stands in quotation marks comes from the contest's [rules] and [specifics], from its form and its organizers' posts, or from Cloud9's [case study].

**Gates**

| | The contest asks | The build has | Met when |
|---|---|---|---|
| G1 | The project "reasonably fits the theme" | A 45-second game for a Cloud9 or JetBrains stand | The first sentence of README and Devpost page says it |
| G2 | It "reasonably applies the required JetBrains tools" | One job for each tool, see C1 | Every row of that table names a session and a commit |
| G3 | New, or significantly updated after November 17, 2026 | A new repo | The first commit lies inside the contest's time, and README says what existed before |
| G4 | It runs consistently and works as the film and the text show | One build for link, stand, film and log. Stand, film and log use the link itself, loaded once and then cut off | Each names its `build`, and that is the commit. If the link has a later one, README says what changed since, and `?check` is green on it |
| G5 | A public repo with all that is needed to run it, and an open source licence that shows under About | A public GitHub repo with the MIT text alone in `LICENSE`. GitHub compares the file with known licences ([licence]) | "MIT license" shows under About. A fresh copy in an empty folder runs by the steps of the README. The notices for Microsoft's files stand in a file of their own, on the page too, because MIT wants its text "in all copies" ([MIT of .NET]) |
| G6 | A working demo link, free until judging ends | GitHub Pages, no login | The link plays in a private window. It stays until February 3, 2027, 6:00 PM Eastern at least |
| G7 | A text that explains the features and shows the use of a JetBrains tool | Text on Devpost: what it does, and the table of tools | Both are on the page |
| G8 | "A short explanation of your approach and how your tool solves the category's problem" | `METHODOLOGY.md`, and the same text in the form | It says why habits, how he learns, how it was tested and what it can't do. It also says how the game solves the stand's problem, each sentence with its proof: the line sees his guess 0.9 seconds before the player does (S2, S4), two keys and five test shots instead of a tutorial (S1), about 80 seconds per visitor (the log), a clean start for the next one (S6), no network and no phone (S10) |
| G9 | A film of less than three minutes, public on YouTube, that shows the project working on its device, without foreign trademarks or music | The film | It is under 3:00 and public, shot on the PC with both screens, with our own sound. It shows no name or logo but Cloud9's and JetBrains'. The last picture says "Not made or endorsed by Cloud9 or JetBrains" |
| G10 | Everything in English | English texts | Everywhere, the session files too |
| G11 | The entrant's own work, "the result of the Entrant's ideas and creativity" | `DECISIONS.md` with two tables: what the entrant decided, in the entrant's words, and what an agent proposed or decided, with the day the entrant confirmed it or "not confirmed" | An entrant may let a coding agent write most of the code and still choose the concept, make the design decisions, play-test each build, give the instructions for changes and do the final review. The organizers have called that way of working eligible. Each of these five has a dated entry in the entrant's words. The entrant has played every tagged build, and the last yes is to the one that stays on January 12 |
| G12 | GRID's match data stays out of the repo | No match data at all | None in the repo |
| G13 | Riot's developer policies, and "original names, artwork, assets and presentation" | Own names, drawings and sounds | The word check in S13 is green. Where a text names a game by Riot, Riot's notice stands with it ([riot]) |
| G14 | Other data is named and used within its terms | The rock-paper-scissors games of 52 people shaped the rules. They aren't in the repo | `METHODOLOGY.md` names the study (Guennouni and Speekenbrink 2022, 52 people, 50 rounds each, [study]), the R package `sdamr`, its licence and what it was used for |
| G15 | A name that doesn't begin with "Cloud9" or "JetBrains" | UNREADABLE | Repo, page and film carry it |
| G16 | One category, handed in before January 12, 2027, 2:00 PM Eastern, and unchanged after that | Category 3 | A complete version is in by January 5, the last change before January 12, both 2:00 PM Eastern |

**Preferred**

| | The contest asks | The build has | Met when |
|---|---|---|---|
| P1 | "Did you use JetBrains IDEs with JetBrains Air to build or orchestrate your project?" | Air inside Rider from the first commit on | Every commit names its session, so the answer is a true yes |
| P2 | "we encourage committing your .idea, .junie or .air folder as supporting evidence" | `.idea` as Rider writes it, without `workspace.xml`, and Junie's plan in `.junie` | Both are in the repo, and neither was filled by hand |
| P3 | For the bonus prize, a write-up judged by "how clearly and completely" it shows the use of the tools | `AI_SHOWCASE.md` | Its link is in the form. It shows which tool did what, what was accepted, changed and refused, and what went wrong |
| P4 | A page that a fan can use without running a script | A link, nothing to install | S17 holds |
| P5 | An idea of its own. The contest's page suggests "a creative aim-trainer" | Here you are the target | S2 and S4 hold |
| P6 | GRID's data, for categories 1 and 2 | Nothing to do in category 3 | |

**Criteria**

| | The contest asks | The build has | Met when |
|---|---|---|---|
| C1 | "How thoroughly and skillfully does the project use JetBrains tools?" | Named jobs. Rider: the solution, the tests in its window, one real fault found with its debugger, its inspections before and after, its refactorings. Air: every session, and a review with notes for each part. Junie: the day's list from its own plan, and reviews of the later parts | `AI_SHOWCASE.md` has a table with numbers: 40 of 40 runs, findings before and after, refactorings, Junie's remarks accepted and refused. If Junie is there, one film without a cut shows one of its sessions from prompt to commit |
| C2 | "a complete, coherent product experience, not just a technical proof of concept" | Every screen of section 2 in the locked look, on all three nights | S5, S13 and S15 hold, and every way out of a screen leads somewhere |
| C3 | "a credible, specific case for solving a real problem for a real audience" | One fan plays and the rest wait. Here the line knows more than the player. About 45 visitors an hour, by our own sum | The film shows both screens at one moment. The page gives Cloud9's two numbers and ours: how many people played, how many runs, how many played again. If nobody from outside has played, it says so |
| C4 | "How creative and novel is the concept and does the project differ from existing concepts?" | He calls his shot before you move, and gets scored on it. That is a new mix and no invention | S2 to S4 hold, and nothing is claimed that AGENTS.md forbids |
| C5 | "Does the video clearly demonstrate the project working end-to-end?" It also has to say what problem is solved, for whom, and why it matters | The film | The game works on screen within 10 seconds. One run is uncut. Start, run, card, letters, board and show come in one go. The problem, who it is for and why it matters take one sentence each |
| Hints | "Can a fan pick it up instantly and finish a run in under 3 minutes?" Last year's winners were chosen "based on design and usability for Cloud9 staff" | M3 and M4 | README has a set-up for staff in five steps or fewer |

**Category 3**

| | The contest asks | The build has | Met when |
|---|---|---|---|
| M1 | "a complete playable loop (start → play → clear ending/score screen)" | The way from one visitor to the next in section 2 | S1 holds, and the robot goes round without help |
| M2 | "resetting cleanly between players and remaining responsive during sustained use" | S6, a hundred runs in a row, eight hours | The log passes all four points in both windows, and S6 and S16 hold |
| M3 | A session "ideally under 3 minutes" with "high replayability" | 45 seconds, about 80 with letters and board. The card names what to try next, or dares you to prove his hunch wrong, and he forgets you between runs | S19 holds |
| M4 | Simple controls "that anyone can understand instantly with no tutorial" | Two keys, five test shots that teach, "Slower", "Less motion", the card as text for screen readers | S1, S14, S15 and S18 hold. That nobody needs a tutorial is only shown when people who have never seen it play |
| M5 | "reliable operation in an event environment" | Nothing to clean, no phone, no network. It repairs itself, and staff see when something is wrong | S7 to S12 hold, and the log has passed |
| M6 | "a skill that is actually useful to competitive gamers" | Not being where the shot goes, which is the other half of aiming | "Good shooters aim where you'll be. So does he." is in the run. README, METHODOLOGY, Devpost page and film name the skill in one sentence: not being where a shooter who leads the target expects you. The card shows how often he had you, and what luck would get if he beat it |
| M7 | A high score list "that can be displayed on a separate monitor" and works without Wi-Fi | The line's window with today's board and "Best today", stored on the PC | It is filmed on two real screens with the network off, and the staff page says so |
| M8 | "capture the excitement of esports" | The line sees it coming, the player doesn't | Everything is drawn and played by our own code |
| M9 | "Rider recommended" | Rider is the only IDE | Sessions and `.idea` show it |
| M10 | Fun for fans of both companies, also "while waiting in line" | A night in the stands, a night in the code, and a line that watches with a guess the player doesn't have | Both nights are in the film. The line doesn't shoot (row "turn") |

## 12. Not known

| Question | What settles it | What hangs on it |
|---|---|---|
| Does Rider stop in the JavaScript of a running page? In its C# it does (session 06). In the JavaScript it didn't on the first load. The rest of what part `start` had to settle is answered: C# runs in the browser, on the link and without a network, and a first visit loads 1.77 MB, and 0.05 MB more in the background (session 07) | A breakpoint, set by hand in Rider | Little. The rules can be debugged as tests |
| Is C# in the browser quick enough when the page also draws and plays sound? The rules alone are (session 07): with half the processor busy a whole run takes 0.1 s, joining late 0.17 s at most, and no step of a first run more than 3 ms. With the processor slowed to a quarter joining late took up to 2.2 s | Frames counted in both windows | S7, S16 |
| How much memory do two windows take, and does it grow? | The eight hours | M2, M5 |
| Is it fun, and does anybody understand "Run to your letter. Then hold still."? | People | M3, M4, C3 |
| What does a Cloud9 or JetBrains stand look like? | Nobody here can tell | The third assumption |

[rules]: https://cloud9.devpost.com/rules
[specifics]: https://cloud9.devpost.com/details/submission-specifics
[case study]: https://cloud9.gg/case-study/jetbrains-hackathon/
[policy]: https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core
[interop]: https://learn.microsoft.com/en-us/aspnet/core/client-side/dotnet-interop/wasm-browser-app?view=aspnetcore-10.0
[channel]: https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API
[online]: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine
[wake lock]: https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API
[memory]: https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/timing/memory_info.cc
[runner]: https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md
[licence]: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
[MIT of .NET]: https://github.com/dotnet/aspnetcore/blob/main/LICENSE.txt
[riot]: https://developer.riotgames.com/policies/general
[study]: https://doi.org/10.1007/s42113-022-00133-6
