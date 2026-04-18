# Plant data portal

Web application for managing gardens, plants, collections (seed/pollen bank), tasks, reporting, and related workflows.

## Documentation

- **Using the app (end users and admins):** [docs/users/README.md](docs/users/README.md)
- **Developers and operators:** [AGENTS.md](AGENTS.md), [docs/README.md](docs/README.md), [schema/README.md](schema/README.md)

## Quick start (development)

```bash
pnpm install   # or npm install
cp .env.example .env.local   # then set DATABASE_URL and secrets
pnpm db:schema               # if you apply SQL manually; see schema/README.md
pnpm dev                     # see package.json — default uses webpack
```
