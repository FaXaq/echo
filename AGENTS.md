# AGENTS.md

This file tells AI agents how to work in this repo.

## Project

Echo helps musicians organize their music and creation process:

- For individual users: organize personal resources (tracks, files, ideas) tied to their creative process.
- For bands/organizations: handle the organizational side (planning, drive/file storage, money, tasks) alongside the creation process.

## Development principles

- Be concise. Write code that is easy to understand and maintain — keep it simple.
- Do not write comments unless necessary.
- The gate at the end of development should be green. Don't validate at each step — validate once at the end with `pnpm validate:quiet` (same checks as `pnpm validate`, minimal output — only failures are printed).
- Don't annotate function/variable return types where TypeScript can infer them — let inference do the work. Only annotate when inference is insufficient, ambiguous, or the signature is a public package boundary that benefits from an explicit contract. Example: ports (e.g. `CreateOrganizationCommandPort`) should be typed — they're the contract between layers, not an implementation detail.

### Concurrency

Echo's users are small bands; concurrent edits of the same row are rare. Don't add row locks (`forUpdate`, `forNoKeyUpdate`), advisory locks or retries just because a race is possible. Guard a race only when it could lose or corrupt user data (e.g. deleting a file that's being added elsewhere). A cosmetic glitch (duplicate name, duplicate version number) is acceptable; if it ever matters, prefer a DB constraint over a lock.

### Low-noise commands

Prefer these over their verbose equivalents to save tokens — passing checks print nothing, failures print in full:

- `pnpm validate:quiet` — full gate (lint, typecheck, test, i18n check)
- `pnpm lint:quiet`, `pnpm typecheck:quiet`, `pnpm i18n:check:quiet`
- `pnpm test:quiet`, `pnpm test:web:quiet`, `pnpm test:api:quiet` — append `-- <path>` to run a single test file

## Banned

- TypeScript `as` type assertions, in source and test code. Prefer proper typing instead: typed factories/helpers, type guards, or the library's own inferred types. For example, better-auth hook payloads are typed as `T & Record<string, any>`, so additional fields are already accessible without a cast (e.g. `organization.isPersonal`).

## Agent skills

### Issue tracker

Issues live in Linear (team prefix `ECH`), reached through the `linear-server` MCP server — not GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, each label string equal to its name. See `docs/agents/triage-labels.md`.

### Domain docs

Multi-context — a root `CONTEXT-MAP.md` pointing at per-context `CONTEXT.md` files under `apps/*` and `packages/*`. See `docs/agents/domain.md`.

### Module DI pattern

`packages/modules/src/<module>/infrastructure` and `app` follow a port/factory DI pattern — when `db`/`scope` are explicit port args vs. when a dependency is closed over by the factory, and why `app/` never imports `infrastructure/` directly. See `.claude/skills/di-ports-and-factories/SKILL.md` and ADR-0004.

### Empty states

Every list in `apps/web` must render a `ListEmptyState` when it has no items. See `.claude/skills/frontend-empty-states/SKILL.md`.

## Translations

- UI strings (`apps/web/src`): mark with Lingui macros (`Trans`, `t`, `msg`), then run `pnpm i18n:extract` to add them to `packages/i18n/locales/{locale}/messages.po`, fill in `msgstr` for `fr` by hand, then `pnpm i18n:compile`. In JSX, prefer `<Trans>` over `t`\`...\` — reserve `t` for strings needed outside JSX (attributes, variables, non-component code).
- Email strings (`packages/i18n/src/email-messages.ts`): not macro-based — that file runs in `apps/api` (tsx, no macro transform) and can't use Lingui macros. Add the descriptor to `emailMessages` and its French string to `emailTranslationsFr` by hand.
- No auto-translation is configured; all `msgstr`/`emailTranslationsFr` values must be written manually.
