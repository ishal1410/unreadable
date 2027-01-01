# UNREADABLE

A 45-second game for a Cloud9 or JetBrains stand at an event. You are Bigfoot, and a camera on three legs learns how you move. It takes its picture where it expects you to be 0.9 seconds later. Stay blurry.

**It is still being built, so there is nothing to play yet.** So far [the page](https://ishal1410.github.io/unreadable/) only shows the stage: the camera, the crowd, and you as Bigfoot. Nothing moves yet. Open it once, and after that it works without a network too. The repo also holds the rules of the game in C#, with tests that play forty recorded runs again, and the texts listed below. It is meant for category 3 (event mini game) of the [Cloud9 x JetBrains hackathon 2026](https://cloud9.devpost.com/).

The idea, a prototype with its design, the forty recorded runs and the spec are older than this repo. They were made with Claude Code outside Rider. From that prototype come the numbers and sentences the tests compare with, and the shapes, colours, times and words of everything you see. The code is written new, in agent sessions that run in JetBrains Air inside Rider, and every commit names its session.

Two files are Microsoft's: the service worker, which keeps the page for play without a network, and its stand-in for development. They come from the .NET project template, with one change. [THIRD-PARTY-NOTICES.txt](Web/wwwroot/THIRD-PARTY-NOTICES.txt) holds their licence and the notices for .NET, which the page carries too.

## Build and test

You need the .NET 10 SDK, 10.0.404 or newer. The first build fetches about 50 MB of packages from nuget.org: xUnit for the tests, and three from Microsoft that bring C# into the browser.

```powershell
dotnet build
dotnet test
dotnet run --project Web              # the page, at http://localhost:5000
dotnet format --verify-no-changes     # prints nothing if the layout of the code is right
```

The tests play the forty recorded runs step by step. They compare 13 numbers for each of the 1,320 shots, and what the card says at the end. A few small ones check what those runs can't show.

Then eighteen players with different habits play forty runs each. A second count goes through their shots and checks whether every sentence on their cards is true. It shares no code with the card.

What these texts claim about the rules is tested too, for example that a fixed pattern ends on READ. In [ClaimTests.cs](Tests/ClaimTests.cs) the name of each test is the claim. Numbers marked "prototype" are the exception, because nothing in this repo can show them.

The page tests itself at `http://localhost:5000/?check`. So far it has thirteen checks. Together they take 20 to 70 seconds on the PC it is built on, depending on the browser and on what else the PC does:

1. C# gives the right eight numbers.
2. The numbers of a run and its shots fit together, step by step.
3. C# forgets a run as soon as the page drops it.
4. Four runs played in turn come out the same as one by one.
5. Every letter and digit of the big tape letters is drawn.
6. His photo is as wide as the range that counts, and stands where he aimed.
7. What the player sees doesn't change with what he expects. What the line sees does.
8. Whoever opens the page sees the stage.
9. Every file it needs without a network is there and is the right one.
10. After one visit the browser has stored these files.
11. The forty recorded runs come out the same in the browser.
12. Hundreds of runs don't take more and more memory.
13. It asks only for its own files.

Checks 5 to 8 look at no picture. They read what the page asks its canvas to draw.

The development server can't do 9, 10 and 13. They need the page as it goes online, and any small web server, for example Python's:

```powershell
dotnet publish Web -c Release "-p:ServiceWorkerAssetsManifestVersion=$(git rev-parse --short=7 HEAD)"
python -m http.server 8420 --bind 127.0.0.1 -d Web/bin/Release/net10.0/publish/wwwroot
```

Then open `http://127.0.0.1:8420/?check`. The long setting in the first line gives the page its build number, the first seven characters of the commit. The page shows it.

## How it goes online

A push doesn't change the page. GitHub only runs the tests and the page's own checks. Somebody has to start [the workflow](.github/workflows/pages.yml) by hand to put the page online, and it stops if anything is red:

```powershell
gh workflow run pages.yml
```

## What is where

| | |
|---|---|
| `Rules/` | C#, the game without a picture, and what the card says at the end of a run |
| `Web/` | The page, and the C# it can call |
| `Tests/` | The tests, and `golden.json` with the forty recorded runs |
| [docs/SPEC.md](docs/SPEC.md) | What has to be true when it is done, and how that gets checked |
| [DECISIONS.md](DECISIONS.md) | Who decided what: the entrant, or an AI agent |
| [docs/sessions/](docs/sessions/) | One file per agent session: the prompt word for word, what came out, what nobody checked |
| [AGENTS.md](AGENTS.md) | The rules every agent session follows |

[MIT licence](LICENSE). Not made or endorsed by Cloud9 or JetBrains. JetBrains is a trademark of [JetBrains s.r.o.](https://www.jetbrains.com/)
