# Research 01 — Foundations

> Board game session saver: pause a physical game and pick it up later where you left off.
> Phase: research, iteration 1. Date: 2026-12-22. Language of the product: **PT-BR only** for now.
> Versions were checked on that date against the npm registry; library behaviour through Context7 (see §9).

> **Partly superseded.** The [ADRs](../adr/) win wherever they disagree with this document:
> - Native Expo app (§6) → installable web app (ADR-0002)
> - Backoffice, backend, monorepo (§4.1) → none (ADR-0001)
> - The 8 building blocks and pack versioning (§1, §4.2) → smaller format (ADR-0003, ADR-0004, [research 02](02-game-format-stress-test.md))
> - Trademark risk (§7) → accepted for private use (ADR-0001)
> - The effort estimates (§8) assumed the old scope and no longer apply.
>
> The pause and resume rituals (§2) and UX principles (§3) still stand.

---

## 0. TL;DR

| Topic | Recommendation |
|---|---|
| Core concept | **"Pausar" and "Retomar" as guided rituals**, not forms. Saving is a short game you play with the table; resuming is a step-by-step setup guide. |
| Plug-and-play games | **Declarative Game Packs** (JSON manifest + icons + PT-BR glossary), interpreted by a **generic engine** in the app. No per-game code for most games. |
| Architecture | **Offline-first mobile app** (local SQLite) + **small backoffice** that publishes versioned Game Packs. One TypeScript monorepo; separate deployables. No user accounts in the MVP. |
| Mobile stack | Expo SDK 58 (RN 0.88, React 19.3, New Architecture only), Expo Router, expo-sqlite + Drizzle, Reanimated 4, Zod. |
| Backoffice stack | Payload CMS 3.x (runs inside Next.js) + Postgres, *or* no backoffice at all in the MVP (packs bundled in the app). |
| Start with | A **trading/property game pack** inspired by Monopoly. **Watch the IP issue** (§7). |
| Effort | MVP with one game, local only: **~6–9 weeks for one developer**. Backoffice and a second game: **+4–6 weeks**. |

---

## 1. The problem, in concrete terms

What has to be restored to resume a Monopoly match (the reference game):

| State | Owner | Shape |
|---|---|---|
| Money | each player + bank | a number (or a count of bills per denomination) |
| Properties / railroads / utilities | player or bank | an owned item, plus **per-item state**: houses 0–4, hotel, mortgaged |
| Houses and hotels in stock | bank | a limited counter (32 / 12) |
| "Get out of jail" cards | player or deck | a card held by someone |
| Token position | each player | a board square index |
| In jail? turns in jail | each player | a flag and a counter |
| Whose turn | the table | a pointer to a player |
| Free Parking pot (house rule) | the table | a counter, optional |

Generalised, almost every board game reduces to a small set of **primitives**:

1. **Players** (name, color, avatar)
2. **Resources**: numeric counters per player or per zone (money, wood, victory points)
3. **Items**: unique named things with an owner and per-item attributes (properties, territories, cards held face-up)
4. **Card stacks / hands**: ordered or unordered collections (decks, discard piles, hidden hands)
5. **Positions**: where a token sits on a track or graph (board square, score track)
6. **Flags**: booleans and small counters per player (in jail, turns skipped)
7. **Turn / round / phase** pointer
8. **Free notes and photos**: the escape hatch for anything not modeled

**Design consequence:** if the engine understands these 8 primitives, a new game is *data*, not code. That is the plug-and-play answer.

---

## 2. Gamified. The central design pillar

Gamification here should **not** mean points and badges added on top of a form. The act of saving has to *feel like part of the game*, because the table is tired and wants to leave. Saving has to be **fast, social and satisfying**.

### 2.1 Ritual de Pausa (save flow)

The phone is passed around the table, or one person "plays banker":

1. **"Quem está na mesa?"** Pick players (remembered from the last session). Each player gets color, token and avatar.
2. **"Hora de contar o dinheiro!"** Per player, a **cash register UI**: tap bill images (R$1, 5, 10, 20, 50, 100, 500) to add them, swipe to remove. Running total with a counting animation. Faster and more fun than typing "1.375".
3. **"De quem é esse terreno?"** A **mini board** with the property tiles. Tap a tile, then tap the player's avatar (or drag the avatar onto tiles). Long-press for houses, hotel or mortgaged. Color groups light up when a set is complete ("Monopólio do grupo laranja! 🟧").
4. **"Cartas especiais"**: who holds "Saia da prisão".
5. **"Onde estão os peões?"** Drag tokens onto the board. Mark who is in jail.
6. **"De quem é a vez?"**
7. **Foto de segurança (optional)**: take one photo of the board as a backup.
8. **Resumo + "Salvar partida"**: a celebratory snapshot card (leaderboard by net worth, "Fulano está dominando o tabuleiro"), shareable.

Gamified mechanics that serve the goal:

- **Progress bar and step count** ("3 de 6"). Reduces abandonment.
- **Juice**: haptics on every tap, coin sounds and bill-stack animations (Reanimated 4), confetti on save.
- **Auto-checks as mini-challenges**: "Sobraram 3 casas no banco? O jogo tem 32 no total, conferem?" Validation phrased as a game, using rules from the pack (house and hotel stock, total properties).
- **Speed badge**: "Pausa relâmpago — salvo em 2min14s". This pushes toward speed, which is what users actually want.
- **Session stats over time**: hours played, number of sessions, "partida mais longa", who wins most. The long-term hook.
- **Narrative flavor from the pack**: the pack supplies the jargon ("Banqueiro", "Hipotecar", "Construir"), so the ritual speaks the game's language.

### 2.2 Ritual de Retomada (resume flow)

Inverse of the save flow, as a **setup checklist**:

1. "Separe o tabuleiro, peões e dinheiro do banco."
2. Per player: "**Ana**, pegue: 2×R$500, 1×R$100, 3×R$20…" (the app computes a bill breakdown if only totals were saved). Checkboxes.
3. "Distribua os títulos": a list grouped by player, with tiles shown visually.
4. "Coloque as casas/hotéis", "Posicione os peões", "Ana tem a carta Saia da prisão".
5. "**Ana começa!**" The session timer resumes.

### 2.3 Optional later: "Modo Banqueiro" (live tracking)

Instead of saving once at the end, the app is used *during* play as a digital bank (pay rent, buy, mortgage). Then saving is instant, because state is always current. This is a bigger product (it competes with existing "Monopoly banker" apps) and should be a later iteration. Keep the data model compatible with it: an **event log** (see §4.3) makes that natural.

### 2.4 Optional later: AI/vision assist

Take a photo of the table and suggest the state (counting bills, recognising title deeds). Feasible with current multimodal models, but accuracy on piles of paper money is doubtful. Treat it as a **suggestion that the user confirms**, and only after the manual ritual works.

---

## 3. Mobile first and easy to learn: UX principles

- **One-handed, thumb zone**: primary actions in the bottom 40% of the screen; big tap targets (≥48dp).
- **Pass-the-phone design**: high contrast, large type, works in a dim living room; a "virar para o próximo jogador" transition.
- **No onboarding wall**: the first screen is "Novo jogo → escolha o jogo". Learn by doing, with tooltips on first use.
- **Interruptible**: every step autosaves a draft. If the phone locks mid-ritual, nothing is lost.
- **Offline always**: a game night happens anywhere.
- **No account required** for the core loop. Accounts and cloud sync come later, only to back up sessions or share across phones.
- **Undo everywhere**, instead of confirmation dialogs.
- **Accessibility**: never encode player identity by color only (also use an avatar or token icon); dynamic type; screen-reader labels from the pack glossary.

---

## 4. System design

### 4.1 Shape

```
┌─────────────────────────────┐        ┌──────────────────────────────┐
│ Mobile app (Expo)            │        │ Backoffice (Payload on Next) │
│  • Generic engine            │  GET   │  • Game Pack editor           │
│  • Rituals (save/resume UI)  │◀──────│  • Glossary PT-BR, icons      │
│  • Local SQLite (sessions)   │ packs  │  • Versioning + publish       │
│  • Pack cache                │  (CDN) │  • Postgres + object storage  │
└─────────────────────────────┘        └──────────────────────────────┘
        (future) ──── sync sessions ────▶ API + auth
```

- **Monolith or not?** A **modular monolith in one monorepo** (pnpm workspaces or Turborepo) with three packages:
  - `apps/mobile`: Expo app
  - `apps/backoffice`: Payload CMS (Next.js)
  - `packages/game-schema`: **the shared contract**: Zod schemas and TypeScript types for Game Packs and saved state, plus the validators. Both apps import it.
- The backoffice only **publishes static JSON + assets to a CDN**. The app does not need a live API to work. This keeps hosting cheap and the app offline-first.
- **Simplest MVP**: no backoffice yet. Packs are JSON files in `packages/game-packs/`, bundled into the app. Build the backoffice once there are 2–3 games and editing JSON by hand hurts. The schema package makes this a clean, later swap.

### 4.2 Game Pack: the plug-and-play unit

```jsonc
// game-packs/imobiliario-classico/pack.json (illustrative)
{
  "id": "imobiliario-classico",
  "version": "1.0.0",
  "schemaVersion": 1,
  "minPlayers": 2, "maxPlayers": 8,
  "locale": "pt-BR",
  "glossary": {                       // game-specific jargon
    "currency": "R$", "bank": "Banco", "item": "Título",
    "mortgage": "Hipotecar", "house": "Casa", "hotel": "Hotel"
  },
  "resources": [
    { "id": "money", "label": "Dinheiro", "scope": "player",
      "denominations": [1, 5, 10, 20, 50, 100, 500], "icon": "cash" }
  ],
  "itemGroups": [ { "id": "orange", "label": "Laranja", "color": "#F5A623" } ],
  "items": [
    { "id": "av-paulista", "label": "Av. Paulista", "group": "orange",
      "attributes": { "buildings": { "type": "int", "min": 0, "max": 5 },
                      "mortgaged": { "type": "bool" } } }
  ],
  "stocks": [ { "id": "houses", "label": "Casas", "total": 32 },
              { "id": "hotels", "label": "Hotéis", "total": 12 } ],
  "cards":  [ { "id": "jail-free", "label": "Saia da prisão", "copies": 2 } ],
  "track":  { "id": "board", "squares": 40 },
  "playerFlags": [ { "id": "inJail", "label": "Na prisão", "type": "bool" } ],
  "rules": [ { "kind": "stockConservation", "stock": "houses" } ],   // validation as mini-challenges
  "ritual": ["players", "money", "items", "cards", "track", "turn", "photo"],  // step order
  "assets": { "board": "board.svg", "icons": { "cash": "cash.svg" } }
}
```

Key decisions:

- The **ritual is generated from the pack**. Each primitive has a ready-made step UI (cash register, tile grid, token track…). The pack orders and labels the steps. A new game needs **zero new screens** if it fits the primitives.
- **Escape hatch for odd games**: a pack can declare a `customStep` that references a component registered in the app by ID. That one needs an app release, but it stays rare.
- **Localisation is per game, not global.** App-wide UI strings ("Salvar", "Voltar") live in the app; game terms live in the pack's `glossary`. When i18n comes later, a pack ships `glossary.pt-BR`, `glossary.en`… From day one, wrap strings anyway (Lingui or i18next), even with only PT-BR.
- **Versioned packs**: a saved session records `packId@version`. Pack updates must be backward compatible, or ship a migration. The engine must still load a session saved with an older pack.

### 4.3 Saved state model

Two options:

| | Snapshot | Event log |
|---|---|---|
| What is stored | the whole state at pause time | every change ("Ana compra Av. Paulista") |
| Fits | Ritual de Pausa (MVP) | Modo Banqueiro (later) |
| Complexity | low | medium |

**Recommendation:** store **snapshots** in the MVP, in a shape that can be *derived from* an event log later. Local tables (Drizzle + expo-sqlite):

- `games_installed (pack_id, version, manifest_json)`
- `sessions (id, pack_id, pack_version, title, created_at, status)`
- `session_players (session_id, player_id, name, color, avatar, order)`
- `snapshots (id, session_id, created_at, state_json, duration_played_s, photo_uri)`

`state_json` is validated with the Zod schema **generated from the pack** (resources, items, flags…). Keeping state as JSON blobs avoids a schema migration whenever a game changes, and the relational tables cover what has to be listed and queried.

Every pause creates a new snapshot. You get **history for free** ("ver a partida no sábado passado"), and stats come from it.

---

## 5. Design system (UX/UI)

- **Two layers of tokens**:
  1. **App tokens**: neutral shell (spacing, radius, typography, base palette, motion durations). Consistent across all games.
  2. **Pack theme tokens**: each pack overrides an accent palette, board art, icons and sounds. The *chrome* stays the same; the *table* changes per game.
- **Component kit by primitive**: `CashRegister`, `ItemGrid / BoardMap`, `CardHolder`, `TokenTrack`, `FlagToggle`, `TurnPicker`, `PlayerChip`, `RitualStep` (progress header + bottom CTA), `SnapshotCard`. These map 1:1 to the engine primitives in §1, so the design system *is* the plug-and-play surface.
- **Visual direction (to explore next iteration)**: tactile and "tabletop". Felt and cardboard textures, chunky shadows, playful but legible type. Not a generic fintech look. Test it in Figma before coding.
- **Motion**: Reanimated 4 (CSS-style transitions and animations, New Architecture only, which matches SDK 58). Haptics through `expo-haptics`. Sounds through `expo-audio`, off by default with a toggle.
- **Icons**: one app icon set (Lucide or Phosphor), plus pack-provided SVGs for game-specific concepts.

---

## 6. Tech stack (current versions, checked 2026-12-22)

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Expo SDK 58** (stable, 58.1.4): React Native 0.88.2, React 19.3, RN Web 0.21 | New Architecture is mandatory since SDK 55. SDK 59 (RN 0.89) is still pre-release (`next`); upgrade once it is stable. |
| Navigation | **Expo Router 58.x** (file-based) | |
| Local DB | **expo-sqlite + Drizzle ORM** | `useLiveQuery` (needs `enableChangeListener: true`) and `useMigrations` with bundled migrations. |
| Validation / contract | **Zod** in `packages/game-schema` | Shared by the app, the backoffice and CI pack linting. |
| UI state | **Zustand** for ritual draft state; persisted to SQLite | Light. Consider XState only if ritual flows get complex. |
| Animation | **Reanimated 4.x** (+ react-native-worklets), Gesture Handler | Use the versions SDK 58 pins (4.7.1 / 0.13.3), via `npx expo install`, not npm latest (4.8.1). |
| Styling | **Unistyles 3.x** (recommended) *or* NativeWind | NativeWind **stable is 4.2.7 (Tailwind v3), documented up to Expo SDK 57**; v5 (Tailwind v4) is still RC. Unistyles 3 (Nitro Modules, multi-theme) fits per-pack theming well. To decide in the next iteration with a spike. |
| SVG | react-native-svg | For boards and icons. |
| Backoffice | **Payload CMS 3.x** (3.97.0) on Next.js + Postgres + S3-compatible storage | Admin panel, versioning and drafts out of the box; TypeScript configs can import the Zod contract. Deferred until 2–3 packs. |
| Builds / OTA | EAS Build + EAS Update | OTA updates help ship pack and engine tweaks quickly. |
| Monorepo | pnpm workspaces (+ Turborepo if builds get slow) | |
| Testing | Vitest / Jest for engine + schema; Maestro for E2E flows | The engine (pack → ritual → state) is pure TS and easy to test. |

---

## 7. Risks and open questions

1. **Intellectual property (important).** "Monopoly" is a Hasbro trademark. In Brazil the classic version is also sold by Estrela as **"Banco Imobiliário"** (trademark). Using these names, board art, street names or card text in a *published* app risks takedown from the app stores. Options:
   - Ship a **generic "jogo de negociação de imóveis" pack** with original names and art, compatible with how people play.
   - Let users **create or rename items themselves** (user-generated packs). The user types "Av. Paulista".
   - Private and personal use only during development is fine. Decide before any public release.
2. **Board game edition variance**: the same game has many editions (Monopoly has hundreds). Packs need "edições" or user-editable item lists.
3. **Hidden information** (private hands in card games): who sees what on a shared phone? It might need a "privado" step where other players look away. That is out of scope for Monopoly, but it matters for the generic engine.
4. **How generic is generic?** Games such as Catan (hex graph, roads), Ticket to Ride (routes) or War/Risk (territories + armies) stretch the primitives. Spike with 2–3 very different games *on paper* before freezing the schema.
5. **Speed of the save ritual**: if pausing takes more than ~3 minutes, people will just take a photo. Measure it with real players.
6. **Do we need a backend at all in v1?** Probably not. Accounts and sync are a separate later decision.

---

## 8. Effort estimate (one experienced developer, part-time doubles it)

| Phase | Scope | Estimate |
|---|---|---|
| 0. Design | Flows, Figma wireframes for both rituals, visual direction, schema v0 | 1–2 wks |
| 1. MVP | Expo app, engine for primitives, SQLite, Ritual de Pausa and Retomada, 1 bundled pack, history list, PT-BR | 5–7 wks |
| 2. Polish and gamification | Animations, sounds, haptics, badges, stats, snapshot share card | 2–3 wks |
| 3. Second game + backoffice | Validate genericity; Payload, publishing, pack download/cache/versioning | 4–6 wks |
| 4. Optional | Accounts + cloud sync, Modo Banqueiro (event log), photo/AI assist | 4–8 wks each |

**Overall difficulty: medium.** No hard technical piece. The real difficulty is (a) **product and UX**: making the ritual fast and fun, and (b) **schema design**: generic enough for many games without becoming a programming language. Expect to iterate on both.

---

## 9. Sources (2026-12-22)

**npm registry** (`latest` tag unless noted): expo 58.1.4 (`next`: 59.0.6), nativewind 4.2.7 (`rc`: 5.0.0-rc.2), react-native-unistyles 3.9.1 (needs RN >=0.85), drizzle-orm 0.45.4, payload 3.97.0, zod 4.6.7, zustand 5.1.1, turbo 2.11.17. SDK 58 pins come from `bundledNativeModules.json` in expo@58.1.4.

**Not checked:** Maestro, Vitest/Jest, Lingui/i18next, icon sets, EAS. The trademark notes in §7 and the estimates in §8 are judgment, not sourced research.

**Context7:**

- Expo (`/expo/expo`): New Architecture always on since SDK 55.
- Drizzle ORM (`/drizzle-team/drizzle-orm-docs`): expo-sqlite driver, `useLiveQuery`, `useMigrations`.
- NativeWind (`/websites/nativewind_dev`): stable 4.2.7 uses Tailwind v3 with Expo SDK 57 support; v5 is RC.
- Reanimated (`/software-mansion/react-native-reanimated`): 4.x is New Architecture only and needs react-native-worklets.
- Unistyles (`/jpudysz/react-native-unistyles`): theming and Expo support.
- Payload (`/payloadcms/payload`): runs inside Next.js.

---

## 10. Proposed next iterations

1. **Gamification deep dive**: storyboard both rituals screen by screen; time-box target (<3 min save); reward catalogue.
2. **Schema stress test**: model Monopoly, Catan, War and Ticket to Ride on paper against the primitives; freeze `schemaVersion: 1`.
3. **Design system v0**: visual direction moodboard, tokens, the primitive component kit in Figma.
4. **IP decision**: generic pack vs. user-generated items.
5. **Tech spike**: Expo 58 + Unistyles vs. NativeWind v5 RC + Drizzle; build the CashRegister step end to end.
