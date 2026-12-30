# UNREADABLE

A 45-second game for a Cloud9 or JetBrains stand at an event. You are Bigfoot, and a camera on three legs learns how you move. It takes its picture where it expects you to be 0.9 seconds later. Stay blurry.

**It is still being built, so there is nothing to play yet.** So far this repo holds an empty solution, a test that reads forty recorded runs, and the texts listed below. It is meant for category 3 (event mini game) of the [Cloud9 x JetBrains hackathon 2026](https://cloud9.devpost.com/).

The idea, a prototype, the forty recorded runs and the spec are older than this repo. They were made with Claude Code outside Rider. The code is written new, in agent sessions that run in JetBrains Air inside Rider, and every commit names its session.

## Build and test

You need the .NET 10 SDK, 10.0.404 or newer. The first build fetches the xUnit test packages from nuget.org, about 20 MB.

```powershell
dotnet build
dotnet test
dotnet format --verify-no-changes     # prints nothing if the layout of the code is right
```

Today there is one test. It checks that the file of recorded runs is complete.

## What is where

| | |
|---|---|
| `Rules/` | C#, the game without a picture. Empty so far |
| `Tests/` | The tests, and `golden.json` with the forty recorded runs |
| [docs/SPEC.md](docs/SPEC.md) | What has to be true when it is done, and how that gets checked |
| [DECISIONS.md](DECISIONS.md) | Who decided what: the entrant, or an AI agent |
| [docs/sessions/](docs/sessions/) | One file per agent session: the prompt word for word, what came out, what nobody checked |
| [AGENTS.md](AGENTS.md) | The rules every agent session follows |

[MIT licence](LICENSE). Not made or endorsed by Cloud9 or JetBrains. JetBrains is a trademark of [JetBrains s.r.o.](https://www.jetbrains.com/)
