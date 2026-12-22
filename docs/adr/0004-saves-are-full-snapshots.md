---
status: proposed
---

# Each pause saves a full snapshot

Every pause stores the complete state of the game as a new snapshot that is never edited afterwards. Resuming reads the latest one. We chose this over recording every move because the app is used when the game stops, not during play, so there are no moves to record.

## Consequences

- Earlier pauses remain available as history, at no extra cost.
- A pause in progress is stored separately as a draft, so a locked phone or closed app loses nothing.
- **Snapshots refer to pack IDs, so an ID already in use is never renamed, reused or removed.** Labels can change freely. New attributes need a default value so that old saves still open. This replaces the pack versions and migrations proposed in research 01.
- Totals that can be calculated, such as houses left in the bank, are not saved, so they can't contradict the rest.
- All games can be exported to one backup file and restored from it, on either phone. Restoring checks the file first and never overwrites a game silently.
- A live "banker mode" would need a new decision.
