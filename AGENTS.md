# Já Volto

A mobile-first web app that saves a physical board game so it can be set up again later exactly as it was. Private: used by two people, on one iPhone and one Android.

## Read first

- `docs/adr/`: decisions. They win over every other document. Follow accepted ones. For a `proposed` one, get the user's approval before building on it.
- `docs/research/`: background. Parts are superseded, as noted at the top of each file.
- `docs/storyboard/index.html`: the pause and resume screens. Open it in a browser.
- `docs/assets-guide.md`: artwork and sound.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the app while developing |
| `pnpm check` | Lint, types, and engine, storage and pack tests |
| `pnpm test:mutation` | Mutation tests; fails if any mutant survives. About 20 seconds |
| `pnpm test:app` | Whole-app test in Playwright's Chromium |
| `pnpm test:app:windows` | The same test from WSL, in the Chrome installed on Windows. Use this on Murilo's computer |

Pushing to `main` publishes the app to https://javolto.cruz.dev.br, so push only when Murilo asks. Never change that address: the saves on the phones belong to it (ADR-0006).

## Where things are

- `src/engine/`: the pack format (`pack.ts`) and the rules that read it (`game.ts`). No React, browser or game names.
- `src/games/`: one data file per game, plus the pack check.
- `src/storage/`: saves, drafts and the backup file.
- `src/ui/`: thin screens. Words that belong to one game go in its pack, not here.

## Rules

- **Language:** everything the user sees in the app is PT-BR. Code, comments and docs are in English.
- **Simple first:** build only what the current step needs.
- **Tests:** work test-first, following ADR-0005. Don't write a test unless you can name the real mistake it would catch.
- **MUST ALWAYS VALIDATE MUTATION TESTS:** a change to the engine, storage or pack check is not done until mutation tests have run and every surviving mutant is resolved as ADR-0005 describes. Report the result, including any mutants you ignored and why.
- **Artwork:** never generate images, characters or sounds with AI. If a screen needs something, use a labelled placeholder, add the item to `docs/assets-guide.md` with instructions, and guide the user through making it step by step. 3D pieces come from scans of the user's real pieces or simple shapes built in code, never from tools that generate models.
- **Tools and libraries:** use current stable versions. Check the npm registry for versions and current docs for behaviour; don't rely on memory.
- **Commits:** Conventional Commits, in US English.
- **Decisions:** write an ADR when a choice is costly to undo and had real alternatives. To change an accepted decision, ask first, then add a new ADR that supersedes it.

## Working with more than one agent

This project is developed with both Claude Code and Antigravity, so it must not depend on either.

- This file is the only place for agent instructions. `CLAUDE.md` just imports it; don't add anything there, and don't create `GEMINI.md`.
- Anything the next session needs goes in the repository, not in one tool's memory or chat history.
- Checks and automation are ordinary project scripts or git hooks that anyone can run from a terminal. They are never features of one agent.
- Don't require a skill, plugin or MCP server that only one tool has.
