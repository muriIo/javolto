---
status: accepted
---

# Private app for two people, with no backend

Only Murilo (iPhone) and his wife (Android) will use this app, and we expect that to stay true. So there is no backend, no backoffice, no accounts and no sync: each game lives on the phone that saved it. We chose this over the backoffice and pack-publishing design in research 01 because it removes most of the work and loses nothing two people need.

## Consequences

- The two phones do not share games. The only way to move one is a backup file (ADR-0004).
- Adding or fixing a game means changing the code and publishing a new version.
- All text is written directly in PT-BR, with no translation library.
- Packs may use the real names and terms from the box, because the app won't go to an app store or be promoted. **Revisit this before sharing it with anyone else.**
