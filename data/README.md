# Data

| Folder | Committed? | What it holds |
|---|---|---|
| `swatches/` | **No** (gitignored) | The team's real fabric photos, collected with [`eval/COLLECT_GUIDE.md`](../eval/COLLECT_GUIDE.md). Layout: `swatches/<swatch_id>/<phoneA\|phoneB>_<n>.jpg` + `swatches/meta.csv`. |
| `synthetic/` | Yes (small) | A handful of procedurally generated **synthetic test textures** used by tests, the lab demo and the seed script. They are not photographs of real cloth. |

Real photos stay off GitHub so that the repository never carries personal photos or metadata.
`run_eval.py` reads `swatches/` directly; only the aggregate results (`eval/results.json`) are committed.
