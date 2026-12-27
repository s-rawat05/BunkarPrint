"""FastAPI application factory."""

from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from app import __version__
from app.config import get_settings
from app.db import Base, get_engine, init_engine
from app.logging_setup import setup_logging
from app.ratelimit import client_hash, limiter
from app.routers import coop, lab, pieces, public, tags, verify
from app.vision.loader import ImageError

log = logging.getLogger("bunkarprint.api")
API_PREFIX = "/api/v1"

DESCRIPTION = """
**BunkarPrint** verifies handwoven cloth by its own thread-level texture.

1. A cooperative enrolls a piece: three phone photos of the cloth through a printed tag's window →
   SIFT/RootSIFT fingerprint → Ed25519-signed certificate.
2. Anyone verifies: scan the QR, photograph the window → `authentic`, `mismatch` (copied tag on
   different cloth), `inconclusive`, `no_record` or `bad_capture`.
3. Clone Radar flags a tag after repeated mismatches.

Synthetic test textures are always labelled as such. The weave-regularity score is **experimental**.
"""


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    setup_logging(s.log_level)
    engine = init_engine()
    if engine.dialect.name == "sqlite":  # dev/tests; Postgres uses Alembic migrations
        from app import models  # noqa: F401

        Base.metadata.create_all(engine)
    log.info("startup", extra={"version": __version__, "env": s.environment, "db": engine.dialect.name,
                               "storage": s.storage_backend})
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title="BunkarPrint API", version=__version__, description=DESCRIPTION, lifespan=lifespan,
                  docs_url="/docs", redoc_url=None, openapi_url="/openapi.json")
    app.state.limiter = limiter
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_origin_list, allow_credentials=False,
                       allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
                       allow_headers=["Content-Type", "X-Coop-Key", "X-Admin-Key", "X-Test-Run"])

    @app.exception_handler(RateLimitExceeded)
    async def _rate_limited(request: Request, exc: RateLimitExceeded):
        return JSONResponse({"detail": "Too many requests — please wait a minute and try again."}, status_code=429)

    @app.exception_handler(ImageError)
    async def _image_error(request: Request, exc: ImageError):
        return JSONResponse({"detail": exc.message, "code": exc.code}, status_code=422)

    @app.middleware("http")
    async def access_log(request: Request, call_next):
        t0 = time.perf_counter()
        response = await call_next(request)
        if request.url.path != f"{API_PREFIX}/health":
            log.info("request", extra={"method": request.method, "path": request.url.path,
                                       "status": response.status_code,
                                       "ms": round((time.perf_counter() - t0) * 1000, 1),
                                       "client": client_hash(request)[:12]})
        return response

    for r in (public.router, verify.router, lab.router, pieces.router, coop.router, tags.router):
        app.include_router(r, prefix=API_PREFIX)

    @app.get("/", include_in_schema=False)
    def root() -> dict:
        return {"name": "BunkarPrint API", "version": __version__, "docs": "/docs", "health": f"{API_PREFIX}/health"}

    return app


app = create_app()

__all__ = ["app", "create_app", "get_engine"]
