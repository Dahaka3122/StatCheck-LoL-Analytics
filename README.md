<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/statcheck-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/statcheck-logo-light.svg" />
  <img alt="StatCheck" src="./docs/statcheck-logo-light.svg" width="320" />
</picture>

StatCheck is a League of Legends player lookup and match analytics web application built with TypeScript, the Riot Games API, and Data Dragon.

## Overview

- **Multi-region lookup:** Search any player by Riot ID (`Name#TAG`) across all 17 supported Riot regions.
- **Ranked and mastery summary:** Inspect Ranked Solo/Duo, Ranked Flex and Ranked 5s tiers, LP, win rates, and top champion mastery.
- **Match history and scoreboards:** Browse recent matches with pagination up to 100 games, expandable team and Arena duo/trio scoreboards, queue performance comparisons, and local filters by queue, champion, and role.
- **Themes and quick access:** Switch between Dark and Light themes or pin favorite profiles and recent searches locally in browser `localStorage`.

## Project structure

- `client/`: React 18, TypeScript, Tailwind CSS v4, TanStack Query, Vite, and Vitest.
- `server/`: Fastify 5, TypeScript, Zod validation, two-minute in-memory caching, Riot API rate limiting, and Vitest.
- `docs/`: Light and Dark `.svg` brand marks used by this repository README.

## Getting started

### Prerequisites

- Node.js (with npm)
- A Riot Games API key from [the Riot Developer Portal](https://developer.riotgames.com)

### Installation and configuration

1. Install workspace dependencies from the repository root:

```bash
npm install
```

2. Create `server/.env` from the example template:

```bash
# Windows cmd
copy server\.env.example server\.env

# PowerShell, macOS, or Linux
cp server/.env.example server/.env
```

3. Open `server/.env` and set your Riot API key (`RIOT_API_KEY=RGAPI-...`). Development keys expire every 24 hours.

4. Start the backend and frontend development servers in two terminals:

```bash
npm run dev:server   # API server on http://localhost:3001
npm run dev:client   # Web app on http://localhost:5173
```

The Vite dev server proxies `/api/*` requests to the backend automatically. Search with any Riot ID such as `Name#TAG`.

## Scripts

Run from the repository root:

- `npm run typecheck`: Type-check both `server` and `client`.
- `npm test`: Run Vitest suites across `server` and `client`.
- `npm run build`: Build production bundles for `server` and `client`.

## Roadmap

Planned work focuses on moving from in-memory caching to persistent storage and deeper analytics:

- Persistent match storage in PostgreSQL (Prisma) with Redis caching and background syncing (a local `docker-compose.yml` for Postgres and Redis is included for development)
- Deeper match history filtering across full server-side match history
- Head-to-head player comparisons, ranked LP progression, and performance trends
- Shareable profile URLs, duo statistics, and CI/API diagnostics
- And many more to come!

Features and scope remain subject to change as development progresses and depend on Riot Games API availability and policies.

## Legal

StatCheck isn't endorsed by Riot Games. League of Legends © Riot Games, Inc.
