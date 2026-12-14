# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-03 · Maker chose build_backend: Replace starter worker.mjs with the site's real backend, keeping imports under backend/ and static ASSETS serving intact. Implement approved backend-contract.md — why: The blocking check is an unimplemented server, not an invalid product: worker.mjs is still the static starter despite WORKER_REQUIRED. The approved backend contract explicitly assigns implementation of API routes and model distribution to e (from run_7a92f3b2-dbf)

## Open issues
- 2026-12-03 · Backend contact persistence is blocked by the Cloudflare account D1 database limit; no site DB bindings exist yet. Separate preview and production database creation both returned 'maximum number of D1 databases'. — why: Existing account databases belong to other sites; never repurpose them. Account capacity must be increased before provisioning this site's contact store. (from run_7a92f3b2-dbf)

## Lessons
_(none yet)_
