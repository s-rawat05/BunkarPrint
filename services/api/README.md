# BunkarPrint API

FastAPI service that rectifies the tag window, fingerprints the cloth texture, matches it against the
enrolled fingerprint, signs certificates (Ed25519) and runs Clone Radar.

```bash
cd services/api
uv venv --python 3.11 .venv && source .venv/bin/activate
uv pip install -e ".[dev,eval]"
pytest
```
