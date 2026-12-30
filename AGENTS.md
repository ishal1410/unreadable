# Rules for every agent session

UNREADABLE is a 45-second game for a stand at an event: you are Bigfoot, and a camera on three legs learns how you move and takes its picture where it expects you 0.9 seconds later. The people waiting in line see its guess on a second screen before the shot lands, and the player doesn't.

"The entrant" is the person who enters the contest. In all texts "he" is the camera.

**Every ask of the contest gets met.** They stand in section 11 of [docs/SPEC.md](docs/SPEC.md). If one can't be met, tell the entrant in plain words. Never smooth it over in a text.

## A session from start to end

1. The first command is `air-ide whoami`. It answers only in a session that runs in JetBrains Air inside Rider. If Claude Code gets no answer, it must not change this repo. Junie may not have the command. Its session file then gives the `sessionId` of Junie's plan.
2. Work on `main`, in the folder that is open in Rider. Rider's tools only reach the open project, so make no branch and no worktree.
3. Read the diff before the commit. After a refactoring by Rider, read the changed file too.
4. The last act is the session file, committed with the work.

**The session file** is `docs/sessions/NN.md`. It holds no private path and no name but the entrant's.

| Part | What stands there |
|---|---|
| Head | Number, title, start and end in Eastern time, what `air-ide whoami` said (without its folders), version of Claude Code or Junie, model |
| Prompt | Word for word |
| What came out | Commits, tests, numbers |
| Rider did | Builds, test runs, findings before and after, refactorings, what the debugger showed |
| Moments | The prompt that worked. The bug an agent caught. The change that was refused, and why. A screenshot of each if there is one |
| Not checked | Ask yourself at the end: which of these statements have I not seen with my own run? |
| The entrant | What the entrant decided, in the entrant's words, with the time |

**The commit message** says in one line what is different now, then why if that isn't obvious. It ends like this:

```text
Tool: JetBrains Air in Rider 2026.3.2, Claude Code
Session: docs/sessions/05.md
```

Lines that your own set-up adds, such as `Co-Authored-By`, come after these two. In Junie's commits the first line names Junie.

## Commands

PowerShell, from the root of the repo:

```powershell
dotnet --version                        # 10.0.404, the SDK that comes with Rider
dotnet build                            # 0 Warning(s), 0 Error(s)
dotnet test
dotnet format --verify-no-changes       # prints nothing
dotnet run --project Web                # the page while working on it, once there is a Web
```

**What `?check` is for.** `dotnet test` only knows the C# side. With `?check` at the end of its address the page tests itself. It writes each check with its result on the page, and the sum into the title: `OK 3 of 3` or `FAILED 1 of 3: <names>`. A check that can't look is counted apart: `OK 1 of 3, 2 not checked`. That is normal on the development server and not enough for a release. `?check` covers what no C# test can see, such as the same forty runs in the browser, what a screen draws, and whether the offline copy is complete. It comes with the page.

**Nothing red goes online.** The tests are green before a commit, and `?check` is green before a release. A check counts once it has noticed a fault that was put in on purpose. Only `gh workflow run pages.yml` puts the page online, after GitHub has tested it once more. A push only tests.

## Code

- `Directory.Build.props` holds the settings for all projects: `net10.0`, nullable on, warnings are errors, `InvariantGlobalization` on. The SDK is 10.0.404.
- `Rules` has no package, no clock and no dice.
- Never install the `wasm-tools` workload (388 MB). These settings would need it, so never set them: `InvariantTimezone`, `RunAOTCompilation`, `WasmBuildNative`, `EmccMaximumHeapSize`, and `WasmEnableSIMD` to `false`.
- Packages: the three from Microsoft that `Web` asks for by itself, and those of the xUnit template without coverlet. No other.
- The page is one canvas of 1600 by 900 units, HTML for the buttons and the staff page, and plain JavaScript modules. No framework, npm or build step, and no image, sound or font file.
- One clock: the page's own code uses no `setTimeout`, `setInterval` or `Date.now()` for anything that moves or waits. Everything goes by the time `requestAnimationFrame` hands over. Otherwise the checks can't drive the page.
- C# works out everything about the player, and JavaScript shows it. A number that the rules own is never typed in JavaScript. It comes from `Constants()`.
- Before a shot lands, nothing in the player's picture or sound depends on what the camera expects.
- The page asks only for its own files and sends nothing to anybody.
- One thought per line, 120 characters at most. Names are the plain words of the game: warning, shot, picture, place, letters. A comment says why, never what.

## Where things come from

- Code for this repo is written only in an Air session inside Rider, or by Rider's own tools. Never copy code from the prototype or from anywhere else.
- These come from outside, and README has to name them all: the forty recorded runs, three recorded pieces for the show, the numbers, sentences and lists the checks compare with, Microsoft's two service worker files (MIT) with .NET's list of notices, and the design (shapes, colours, times, words).
- `.idea` and `.junie` are evidence of what Rider and Junie did. Never fill them by hand.
- Never in this repo: match data, the data of the 52 people that shaped the rules (GPL-3) or a robot player made from it, an agent's own transcripts, private notes, private paths, licence codes.

## Texts

- English everywhere, the session files too.
- Never on a screen of the game: Cloud9, JetBrains, Riot, VALORANT, League of Legends, "ghost", "scout report".
- Never claim that the line's view is new, that a player gets better during a run, that thinking beats pressing any key at random (2,421 points against 2,533 with the prototype), that the last word measures skill, that playing it trains anybody, or that everything was made in Rider.
- Cloud9 has published two numbers about last year's booth. Quote both as printed and make no ratio out of them.

## Decisions

- What the entrant decides goes into [DECISIONS.md](DECISIONS.md) the same day, as typed. Nobody fills in words for the entrant.
- When a decision changes, change `docs/SPEC.md` first and the code after it.
- Ask the entrant before anything downloads, installs, signs in, agrees to something or goes public. Ask before you change the locked look, the rules, or the words on title and card. Ask before you add a package, hand something in, or change what has been handed in.
- After January 12, 2027, 2:00 PM Eastern nothing changes: not the page, the repo, the film or the Devpost text.

## Where to find what

| | |
|---|---|
| What has to be true, and what stays out | [docs/SPEC.md](docs/SPEC.md), sections 2 and 3 |
| Every ask of the contest, and when it is met | docs/SPEC.md, section 11 |
| Which file holds what | docs/SPEC.md, section 7 |
| The forty recorded runs, and how to read them | `Tests/golden.json`, and docs/SPEC.md, section 9 |
| Who decided what | [DECISIONS.md](DECISIONS.md) |
| What earlier sessions did and left open | [docs/sessions/](docs/sessions/) |
