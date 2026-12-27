# Wireframes

Full-page screenshots of every BunkarPrint page, captured from the running app with
`scripts/capture_wireframes.mjs` (Playwright/Chromium, device scale factor 1, English, light mode unless noted).
Desktop shots use a 1440×900 viewport and phone shots 390×844. Each image is the whole scrollable page, so it is
taller than the viewport. Very tall pages are saved as JPEG (quality 80) to keep the folder small. Elements that
are fixed to the viewport in the app are drawn as if the whole page were one tall screen: the blurred background
photo is stretched over the page, and the console's phone tab bar sits at the bottom. Data is the demo
cooperative's sample data. The two result pages come from `X-Test-Run` checks, so
they carry the "Test run" note.

`wireframes.pdf` has the same screenshots, one per page, titled with the page name and viewport.

- `01-landing-1440.jpg` — Landing, `/`, desktop 1440×900
- `01-landing-390.png` — Landing, `/`, phone 390×844
- `02-verify-1440.png` — Verify (upload), `/verify`, desktop 1440×900
- `02-verify-390.png` — Verify (upload), `/verify`, phone 390×844
- `03-piece-1440.jpg` — Piece page, `/v/BP-9KVABB`, desktop 1440×900
- `03-piece-390.png` — Piece page, `/v/BP-9KVABB`, phone 390×844
- `04-piece-no-record-1440.png` — Piece page — no record, `/v/BP-ZZZZZZ`, desktop 1440×900
- `04-piece-no-record-390.png` — Piece page — no record, `/v/BP-ZZZZZZ`, phone 390×844
- `05-result-authentic-1440.jpg` — Result — authentic, `/result/7a45229f-6306-47cf-97d2-02c38d303a24`, desktop 1440×900
- `05-result-authentic-390.png` — Result — authentic, `/result/7a45229f-6306-47cf-97d2-02c38d303a24`, phone 390×844
- `06-result-mismatch-1440.jpg` — Result — mismatch, `/result/00164011-b9e5-4a19-9a9e-f9629320b51d`, desktop 1440×900
- `06-result-mismatch-390.png` — Result — mismatch, `/result/00164011-b9e5-4a19-9a9e-f9629320b51d`, phone 390×844
- `07-lab-1440.png` — Lab, `/lab`, desktop 1440×900
- `07-lab-390.png` — Lab, `/lab`, phone 390×844
- `08-about-1440.jpg` — About, `/about`, desktop 1440×900
- `08-about-390.jpg` — About, `/about`, phone 390×844
- `09-console-overview-1440.png` — Console — overview, `/console`, desktop 1440×900
- `09-console-overview-390.png` — Console — overview, `/console`, phone 390×844
- `10-console-pieces-1440.png` — Console — pieces, `/console/pieces`, desktop 1440×900
- `10-console-pieces-390.png` — Console — pieces, `/console/pieces`, phone 390×844
- `11-console-piece-detail-1440.jpg` — Console — piece detail, `/console/pieces/BP-9KVABB`, desktop 1440×900
- `11-console-piece-detail-390.png` — Console — piece detail, `/console/pieces/BP-9KVABB`, phone 390×844
- `12-console-alerts-1440.png` — Console — alerts, `/console/alerts`, desktop 1440×900
- `12-console-alerts-390.png` — Console — alerts, `/console/alerts`, phone 390×844
- `13-console-register-1440.png` — Console — register a piece, `/console/register`, desktop 1440×900
- `13-console-register-390.png` — Console — register a piece, `/console/register`, phone 390×844
- `14-landing-hindi-1440.jpg` — Landing (Hindi), `/`, desktop 1440×900
- `15-console-overview-hindi-1440.png` — Console — overview (Hindi), `/console`, desktop 1440×900
- `16-landing-dark-1440.jpg` — Landing (dark mode), `/`, desktop 1440×900
- `17-console-overview-dark-1440.png` — Console — overview (dark mode), `/console`, desktop 1440×900
- `wireframes.pdf` — all of the above in one PDF, one screenshot per page

Regenerate (web app and API running with demo data; the console key comes from the environment, never from a file
in the repo):

```bash
BP_COOP_KEY_FILE=/path/outside/repo/coopkey.txt node scripts/capture_wireframes.mjs \
  --piece BP-XXXXXX --genuine <genuine.jpg> --copied <copied_tag.jpg>
```
