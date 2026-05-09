# JM 商贸 Backend

Egg.js + TypeScript API for the JM 商贸 H5 demo platform.

## Development

```bash
pnpm install
docker compose up -d
pnpm dev
```

The API listens on `http://localhost:7001`.

If MySQL is not reachable, the app falls back to an in-memory demo store so the frontend can still be previewed locally.

## Demo Account

```text
phone: 13800138000
password: 123456
```

## Useful Commands

```bash
pnpm lint
pnpm tsc
pnpm test
pnpm start
pnpm stop
```

Copy `.env.example` to `.env` for production-like local configuration. Never commit real secrets.
