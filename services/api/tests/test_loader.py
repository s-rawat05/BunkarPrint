import io

import numpy as np
import pytest
from PIL import Image

from app.config import VisionParams
from app.vision.loader import ImageError, encode_jpeg, load_image, sniff_mime


def _jpeg_with_gps(w=120, h=80, orientation=None) -> bytes:
    im = Image.fromarray((np.random.default_rng(0).random((h, w, 3)) * 255).astype(np.uint8))
    exif = Image.Exif()
    exif[0x010F] = "TestCam"  # Make
    exif[0x8825] = {1: "N", 2: (26.0, 51.0, 0.0), 3: "E", 4: (80.0, 56.0, 0.0)}  # GPS IFD
    if orientation:
        exif[0x0112] = orientation
    buf = io.BytesIO()
    im.save(buf, "JPEG", exif=exif)
    return buf.getvalue()


def test_sniff_mime_by_magic_bytes():
    assert sniff_mime(b"\xff\xd8\xff\xe0rest") == "image/jpeg"
    assert sniff_mime(b"\x89PNG\r\n\x1a\nrest") == "image/png"
    assert sniff_mime(b"\x00\x00\x00\x18ftypheic....") == "image/heic"
    assert sniff_mime(b"GIF89a....") is None
    assert sniff_mime(b"<html>pretending to be a jpg") is None


def test_rejects_wrong_type_even_with_jpg_name():
    with pytest.raises(ImageError) as e:
        load_image(b"not really an image at all, just text")
    assert e.value.code == "bad_type"


def test_rejects_oversized_upload():
    params = VisionParams(max_upload_bytes=1000)
    with pytest.raises(ImageError) as e:
        load_image(_jpeg_with_gps(), params)
    assert e.value.code == "too_large"


def test_rejects_empty_upload():
    with pytest.raises(ImageError) as e:
        load_image(b"")
    assert e.value.code == "empty"


def test_strips_exif_and_gps():
    raw = _jpeg_with_gps()
    with Image.open(io.BytesIO(raw)) as src:
        assert src.getexif().get_ifd(0x8825), "fixture must carry GPS"
    loaded = load_image(raw)
    out = encode_jpeg(loaded.bgr)
    with Image.open(io.BytesIO(out)) as clean:
        exif = clean.getexif()
        assert len(exif) == 0
        assert not exif.get_ifd(0x8825)
        assert "exif" not in clean.info
    assert b"Exif" not in out
    assert b"TestCam" not in out


def test_applies_exif_orientation():
    raw = _jpeg_with_gps(w=120, h=80, orientation=6)  # rotate 90° on display
    loaded = load_image(raw)
    assert loaded.bgr.shape[:2] == (120, 80)


def test_downscales_long_side():
    params = VisionParams(max_long_side=100)
    loaded = load_image(_jpeg_with_gps(w=400, h=200), params)
    assert max(loaded.bgr.shape[:2]) == 100
    assert loaded.scale == pytest.approx(0.25)


def test_png_roundtrip():
    buf = io.BytesIO()
    Image.new("RGB", (64, 32), (10, 200, 30)).save(buf, "PNG")
    loaded = load_image(buf.getvalue())
    assert loaded.mime == "image/png"
    assert loaded.bgr.shape == (32, 64, 3)
    assert tuple(loaded.bgr[0, 0]) == (30, 200, 10)  # BGR
