# BunkarPrint API — runs on Hugging Face Spaces (Docker SDK, port 7860), Render or Railway.
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=7860 \
    ENVIRONMENT=production \
    LOCAL_STORAGE_DIR=/home/user/data/storage

# Optional: behind a TLS-intercepting proxy, pass its CA with `--secret id=ca,src=/path/ca.crt`.
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then cp /run/secrets/ca /usr/local/share/ca-certificates/build-proxy.crt; fi \
 && apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates libglib2.0-0 libgomp1 \
 && update-ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Hugging Face Spaces run containers as uid 1000.
RUN useradd -m -u 1000 user && mkdir -p /home/user/app /home/user/data && chown -R user /home/user/app /home/user/data
WORKDIR /home/user/app

COPY requirements.lock ./
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export PIP_CERT=/run/secrets/ca; fi; \
    pip install -r requirements.lock

COPY --chown=user pyproject.toml README.md alembic.ini docker-entrypoint.sh ./
COPY --chown=user app ./app
COPY --chown=user migrations ./migrations
RUN pip install --no-deps .

USER user
EXPOSE 7860
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD python -c "import urllib.request,os;urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"7860\")}/api/v1/health',timeout=4)"
CMD ["./docker-entrypoint.sh"]
