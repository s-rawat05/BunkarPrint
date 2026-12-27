---
title: BunkarPrint API
emoji: 🧵
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
license: mit
short_description: Cloth-texture fingerprints for handloom provenance
---

# BunkarPrint API

Backend of [BunkarPrint](https://github.com/s-rawat05/BunkarPrint): verifies handwoven cloth by its own
thread-level texture, photographed through a printed tag's window. OpenAPI docs at `/docs`.

This Space is deployed automatically from `services/api` by the repository's GitHub Actions workflow.
Secrets (set in the Space settings, never in git): `DATABASE_URL`, `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `SIGNING_PRIVATE_KEY`, `ADMIN_BOOTSTRAP_KEY`, `CORS_ORIGINS`,
`IP_HASH_SALT`; variables: `STORAGE_BACKEND=supabase`, `PUBLIC_APP_URL`, `PUBLIC_API_URL`.
