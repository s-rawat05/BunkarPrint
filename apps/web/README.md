# BunkarPrint web

Next.js (App Router, Cache Components) + Tailwind CSS v4 + shadcn/ui + Motion + next-intl (English/Hindi).

```bash
npm install
cp ../../.env.example .env.local   # set NEXT_PUBLIC_API_URL (and NEXT_PUBLIC_SIGNING_PUBLIC_KEY)
npm run dev                        # fetches Satoshi + copies eval results, then starts on :3000
npm test                           # vitest component/unit tests
npm run e2e                        # Playwright end-to-end (needs the API running)
```
