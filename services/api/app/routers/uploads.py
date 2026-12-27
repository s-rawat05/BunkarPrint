"""Bounded reads for multipart uploads."""

from fastapi import HTTPException, UploadFile

from app.config import VISION


def read_upload(file: UploadFile, limit: int = VISION.max_upload_bytes) -> bytes:
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"The photo is larger than {limit // (1024 * 1024)} MB.")
    if not data:
        raise HTTPException(422, "The upload was empty.")
    return data
