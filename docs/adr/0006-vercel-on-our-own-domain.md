---
status: accepted
---

# Host on Vercel, at our own domain

The app is published at https://javolto.cruz.dev.br by Vercel's free Hobby plan. Every push to `main` runs `pnpm check` and the build there, and goes live only if both pass. ADR-0002 says the address must be picked once, because saves belong to it. We use our own domain so the host can change later while the address, and the saves, stay the same.

## Considered options

- **Vercel at a `vercel.app` address:** no domain to look after, but leaving Vercel would mean losing the address and the saves on both phones.
- **Cloudflare Pages:** would also serve a static app like this one. We preferred Vercel.

## Consequences

- **Never change the address, and keep the domain renewed.** Before any unavoidable move, save a copy on each phone and open it at the new address.
- **Install the app only from this address.** Vercel's other addresses for the same app would each keep separate saves.
- **Pushing to `main` publishes to both phones.** They pick up the new version by themselves the next time they're online.
- **Hobby is for personal, non-commercial use,** and on a private repository it only publishes commits authored by the account's owner.
