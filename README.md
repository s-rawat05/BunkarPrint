# BunkarPrint

> **Every handwoven piece already has a fingerprint.**

BunkarPrint verifies handloom cloth by its own thread-level texture, photographed with an ordinary phone
through a window in a printed tag. A copied QR code can be stuck on a fake; the cloth underneath cannot be copied.

Built for **Hack Uttar Pradesh 2026 — ODOP & Cultural Heritage Tech**.

🚧 Work in progress. Full documentation lands as the build proceeds.

## Repository layout

```
apps/web/        Next.js frontend (verify flow, cooperative console, lab, about)
services/api/    FastAPI backend + computer-vision pipeline
eval/            Evaluation harness (real + synthetic)
scripts/         Tag sheets, seeding, smoke tests, README metric updater
docs/            Abstract, architecture, method, demo script, jury Q&A
```

## License

MIT — see [LICENSE](LICENSE).
