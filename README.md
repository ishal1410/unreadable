# UNREADABLE

A 45-second game for a Cloud9 or JetBrains stand at an event. You are Bigfoot, and a camera on three legs learns how you move. It takes its picture where it expects you to be 0.9 seconds later. Stay blurry.

**It is still being built, but you can already play a run** on [the page](https://ishal1410.github.io/unreadable/), with the arrow keys or with A and D: the count, five test shots, 28 that count, and a card at the end. On it stand the word you have earned, your points, every picture he took of you, and what gave you away. The right arrow key shows the run once more as the people in line saw it, and the left one goes on. While nobody plays, the page shows its title, a piece of a run from the line's side, and a joke. Every run is on another night: in the stands, in the code or in the woods. Two switches on the title make it slower and calmer. [The same page with `?line`](https://ishal1410.github.io/unreadable/?line), in a second window of the same browser, is the screen for the people in line: it shows his guess before each shot. Open only one window of the game itself next to it. After opening or reloading the game, press a key in its own window once, because a browser lets no page play sound before that. What is missing: three letters for your name, the day's board, a page for the staff, and playing with the mouse or a finger. Open it once, and after that it works without a network too. The repo also holds the rules of the game in C#, with tests that play forty recorded runs again, and the texts listed below. It is meant for category 3 (event mini game) of the [Cloud9 x JetBrains hackathon 2026](https://cloud9.devpost.com/).

The idea, a prototype with its design, the forty recorded runs, the keys of three recorded pieces for the show, and the spec are older than this repo. They were made with Claude Code outside Rider. From that prototype come the numbers and sentences the tests compare with, and the shapes, colours, times and words of everything you see. The code is written new, in agent sessions that run in JetBrains Air inside Rider, and every commit names its session.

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

The page tests itself at `http://localhost:5000/?check`. So far it has forty-three checks. Together they take about five minutes on the PC it is built on, depending on the browser and on what else the PC does:

1. C# gives the right eight numbers.
2. The numbers of a run and its shots fit together, step by step.
3. C# forgets a run as soon as the page drops it.
4. Four runs played in turn come out the same as one by one.
5. Every letter and digit of the big tape letters is drawn.
6. His photo is as wide as the range that counts, and stands where he aimed.
7. What the player sees and hears doesn't change with what he expects. What the line sees does.
8. The title is there before C# has started, and a key pressed too early isn't lost.
9. On the title your legs run forwards, whichever way you go.
10. Left alone, the page shows title, piece and joke on one night after the other, in both windows at the same time. How to play is always there.
11. A key starts a run in every part of the show, and the piece after it begins anew.
12. The line's window shows the same part of the show as the player's, also if it joins in the middle or one of them loses a moment.
13. After a touch it says how to play with a finger.
14. No screen and no text of the page names a company.
15. A night changes nothing that has to be read in a run, and no sound.
16. Every run is on the next night, or always on the one that is on.
17. "Slower" and "Less motion" can be reached on the title and in the piece, with a click or with the keyboard, and they never overlap, in a wider font either.
18. If the system asks for less motion, the page follows from its first picture on.
19. With less motion nothing jumps, grows or turns.
20. A run goes from the count to the points, and takes 60 seconds at most.
21. The card says what the rules say, and shows every picture he took: as many as he took, as sharp as they were.
22. The points run up, and each part of the name is taped on with a sound of its own.
23. On the card left goes on and right shows the replay, but not before 1.4 seconds. From the replay any key leads back.
24. The replay shows the run once more from the side of the line: his pictures in normal time, and the rest faster.
25. In a wider font no word leaves the card, its button or its place on a photo.
26. After each shot you see, read and hear what happened. A test shot never looks or sounds like a READ.
27. The last key pressed wins.
28. Whoever walks away gets the show back.
29. "Slower" makes all of it slower, and only for one visitor.
30. Only the four keys start a run, and they do nothing else.
31. An error in one picture or a long wait does no harm to a run.
32. The sound of a whole run never gets too loud for the speakers.
33. The first READ of a run comes once more from the line's side, with his photo standing there before you.
34. The line sees the same run as the player, shot for shot, and never a word that is meant for the player.
35. The second window joins at any moment: in the count, in a run, in the look back, on the card.
36. It goes back to the show by itself when the player's window is gone, and follows the next run.
37. Keys work whichever of the two windows was clicked last.
38. The second window says once a second how it is doing.
39. Every file it needs without a network is there and is the right one.
40. After one visit the browser has stored these files.
41. The forty recorded runs come out the same in the browser.
42. Hundreds of runs don't take more and more memory.
43. It asks only for its own files.

Checks 5 to 38 look at no picture and hear no sound. They read what the page asks its canvas to draw and its sound to play. From 7 on they open the page in a frame and press its keys, with a clock that runs faster than a real one. Where the line's window takes part there are two frames, and what one says reaches the other at once.

The development server can't do 39, 40 and 43. They need the page as it goes online, and any small web server, for example Python's:

```powershell
dotnet publish Web -c Release "-p:ServiceWorkerAssetsManifestVersion=$(git rev-parse --short=7 HEAD)"
python -m http.server 8420 --bind 127.0.0.1 -d Web/bin/Release/net10.0/publish/wwwroot
```

Then open `http://127.0.0.1:8420/?check`. The long setting in the first line gives the page its build number, the first seven characters of the commit. The page shows it.

Three things can be added to the address of the page: `?line` for the second window, and `?night=home`, `?night=cloud9` or `?night=jetbrains` to stay in the woods, in the stands or in the code. Put `?night=` into the address of the game, because the line's window takes its night from there.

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
