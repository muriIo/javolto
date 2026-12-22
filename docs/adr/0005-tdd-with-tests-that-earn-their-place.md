---
status: accepted
---

# TDD, with only tests that can catch a real mistake

We write the failing test first, then just enough code to pass it, one behaviour at a time. The promise of this app is "you get back exactly the game you paused", so tests concentrate there. We accept having no automated tests for appearance, and we set no coverage target, because targets reward useless tests.

## The rule

Before writing a test, answer: **"What mistake, one that would matter at the table, makes this fail?"** With no good answer, don't write it. A test that stops earning its place gets deleted.

## Where we test

| Where | Example | What it misses |
|---|---|---|
| **Engine:** most tests | Ana paused with 1.375 in cash → the checklist tells her to take 2×500, 3×100, 1×50, 1×20, 1×5 | Anything on screen |
| **Storage** | A saved game comes back identical; a damaged backup is refused and existing games survive | Differences between the test database and a real phone |
| **Packs:** one check, run on every game | An item belongs to a group that doesn't exist | Wrong but valid data, such as a misspelt street |
| **Whole app:** very few, in a real browser | Pause a game, close the app, reopen it offline, resume it | How it feels; real iPhone behaviour |

Installing, offline use and saving are also checked by hand on both phones before we rely on a new version.

## MUST ALWAYS VALIDATE MUTATION TESTS

Mutation testing makes small deliberate mistakes in our code ("mutants") and runs the tests against each one. If the tests still pass, that mutant **survived**: a real mistake there would go unnoticed.

**A change to the engine, storage or pack check is not done until mutation tests have run on it and every surviving mutant is resolved.** Resolve each one in this order:

1. **The mistake would matter at the table:** add or strengthen a test, following the rule above.
2. **The code makes no difference:** delete or simplify it.
3. **The mutant behaves the same as the original, or the difference doesn't matter:** ignore that single mutant with a comment in the code giving the reason. Never ignore a whole file.

The check passes only when no mutant survives without a reason. That is not a coverage target: never write a test only to kill a mutant.

It doesn't apply to screens or whole-app tests, which are slow to mutate and mostly about appearance. We use [StrykerJS](https://stryker-mutator.io) with Vitest, run by an ordinary project script. Stryker doesn't support Vitest's browser mode, so engine, storage and pack tests must run without a browser.

## What we don't write

- Tests that a component renders, or that compare saved markup.
- Tests of colours, layout, animation or fixed text.
- Tests of what TypeScript or a library already guarantees.
- Tests that check one of our functions called another. We don't mock our own code.
- Tests that calculate the expected value the same way the code does. Expected values are written out by hand.

## Working habits

- See the test fail for the right reason before making it pass.
- Run mutation tests on the changed code once it passes, and on everything before relying on a new version.
- Every bug fix starts with a test that reproduces the bug, if it falls in one of the places above.
- Test names describe behaviour at the table, not functions.
- Screens stay thin: logic worth testing belongs in the engine.
