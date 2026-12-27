# BunkarPrint developer shortcuts. Run from the repository root.
PY ?= services/api/.venv/bin/python
WEB = apps/web

.PHONY: help setup api web test eval eval-synthetic readme tags seed smoke assets compose

help:
	@echo "make setup           install API (Python 3.11 venv) and web dependencies"
	@echo "make api / web       run the API on :8000 / the web app on :3000"
	@echo "make test            API pytest + web typecheck, lint and vitest"
	@echo "make eval            REAL evaluation on data/swatches -> thresholds, README, commit, push (redeploys API)"
	@echo "make eval-synthetic  synthetic benchmark (never changes thresholds)"
	@echo "make tags IDS='BP-…' printable A4 tag sheet"
	@echo "make seed            seed the demo cooperative through the API (needs ADMIN_BOOTSTRAP_KEY)"
	@echo "make smoke           smoke-test a deployment (needs API_URL)"
	@echo "make compose         full local stack with docker compose"

setup:
	cd services/api && uv venv --python 3.11 .venv && uv pip install -e ".[dev,eval]"
	cd $(WEB) && npm ci

api:
	cd services/api && .venv/bin/alembic upgrade head && .venv/bin/uvicorn app.main:app --reload --port 8000

web:
	cd $(WEB) && npm run dev

test:
	cd services/api && .venv/bin/ruff check app tests && .venv/bin/pytest
	cd $(WEB) && npm run typecheck && npm run lint && npm test

eval:
	$(PY) eval/run_eval.py
	$(PY) scripts/update_readme_metrics.py
	git add eval/results.json eval/plots services/api/app/thresholds.json README.md
	git commit -m "chore(eval): update real evaluation results and thresholds"
	git push origin HEAD
	@echo "Pushed. The deploy-api workflow redeploys the backend with the new thresholds."

eval-synthetic:
	$(PY) eval/run_eval.py --synthetic
	$(PY) scripts/update_readme_metrics.py

readme:
	$(PY) scripts/update_readme_metrics.py

tags:
	$(PY) scripts/make_tag_sheet.py --ids $(IDS) -o tags.pdf

seed:
	$(PY) scripts/seed_demo.py --api $${API_URL:-http://localhost:8000} --admin-key $$ADMIN_BOOTSTRAP_KEY

smoke:
	$(PY) scripts/smoke_test.py --api $$API_URL

assets:
	$(PY) scripts/make_assets.py

compose:
	docker compose up --build
