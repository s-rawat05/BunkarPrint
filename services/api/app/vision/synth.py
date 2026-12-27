"""Synthetic test textures — for tests, the lab demo and the synthetic benchmark ONLY.

Every image produced here is a *procedurally generated* woven texture. None of it is a
photograph of real cloth, and every rendered scene is stamped "SYNTHETIC TEST TEXTURE".

Model
-----
* A warp/weft grid (plain weave or 2/1 twill) with a thread period in millimetres.
* Per-thread positional jitter that wanders slowly along the thread (hand-loom irregularity),
  per-thread width variation, slubs (thick spots), dye variation and anisotropic fibre noise.
  These seeded random details are the "fingerprint".
* :func:`simulate_capture` places the scene in a phone photo: perspective tilt (±15°), in-plane
  rotation, scale, defocus blur, exposure/contrast, white balance per lighting condition, sensor
  noise and JPEG compression.

The hardest impostor is a *same-design impostor*: identical weave parameters with a different
random seed — the synthetic equivalent of two cuts from the same bolt.
"""

from __future__ import annotations

from dataclasses import dataclass, replace

import cv2
import numpy as np

from app.vision.tag import GEOMETRY, TagGeometry, render_tag

SYNTHETIC_LABEL = "SYNTHETIC TEST TEXTURE"
LIGHTING = ("daylight", "tube", "flash")


@dataclass(frozen=True)
class WeaveParams:
    period_warp_mm: float = 0.28
    period_weft_mm: float = 0.30
    warp_bgr: tuple[int, int, int] = (48, 28, 132)  # deep maroon silk
    weft_bgr: tuple[int, int, int] = (60, 40, 150)
    pattern: str = "plain"  # "plain" | "twill"
    jitter: float = 0.12  # thread wander, fraction of the period (hand ≈ 0.10–0.20, power ≈ 0.02)
    wander_mm: float = 1.5  # correlation length of the wander along the thread
    width_var: float = 0.18
    slub_rate: float = 0.25
    fibre: float = 0.45
    zari_every: int = 0  # every N-th warp thread is gold zari (0 = none)


HANDLOOM_PRESETS: list[WeaveParams] = [
    WeaveParams(),
    WeaveParams(warp_bgr=(40, 120, 170), weft_bgr=(30, 100, 150), pattern="twill", zari_every=9),
    WeaveParams(warp_bgr=(120, 60, 30), weft_bgr=(140, 80, 40), period_warp_mm=0.25, period_weft_mm=0.27),
    WeaveParams(warp_bgr=(50, 110, 60), weft_bgr=(70, 140, 80), pattern="twill", jitter=0.15),
    WeaveParams(warp_bgr=(150, 140, 200), weft_bgr=(170, 160, 220), period_warp_mm=0.32, zari_every=7),
    WeaveParams(warp_bgr=(30, 30, 40), weft_bgr=(40, 40, 60), jitter=0.10),
]

POWERLOOM_PRESET = WeaveParams(jitter=0.02, width_var=0.04, slub_rate=0.0, fibre=0.25)


def _smooth_noise(rng: np.random.Generator, shape, sx: float, sy: float) -> np.ndarray:
    n = rng.standard_normal(shape).astype(np.float32)
    n = cv2.GaussianBlur(n, (0, 0), sigmaX=max(sx, 0.3), sigmaY=max(sy, 0.3))
    return n / (n.std() + 1e-6)


def weave_texture(height: int, width: int, px_per_mm: float, params: WeaveParams, seed: int) -> np.ndarray:
    """Render a woven cloth texture (BGR uint8)."""
    rng = np.random.default_rng(seed)
    pw = params.period_warp_mm * px_per_mm
    pf = params.period_weft_mm * px_per_mm
    wander = params.wander_mm * px_per_mm

    Y, X = np.mgrid[0:height, 0:width].astype(np.float32)
    # Thread wander: varies quickly across threads, slowly along them.
    dx = _smooth_noise(rng, (height, width), 0.7 * pw, wander) * params.jitter * pw
    dy = _smooth_noise(rng, (height, width), wander, 0.7 * pf) * params.jitter * pf
    u, v = (X + dx) / pw, (Y + dy) / pf
    i, j = np.floor(u).astype(np.int32), np.floor(v).astype(np.int32)
    t, s = u - i - 0.5, v - j - 0.5  # position across the thread, in [-0.5, 0.5)
    i0, j0 = i - i.min(), j - j.min()
    ni, nj = int(i0.max()) + 1, int(j0.max()) + 1

    # Per-thread width, slubs (thick spots along the thread) and dye variation.
    w_warp = 0.92 - params.width_var * rng.random(ni).astype(np.float32)
    w_weft = 0.92 - params.width_var * rng.random(nj).astype(np.float32)

    def slubs(n_threads: int, length: int) -> np.ndarray:
        prof = np.ones((n_threads, length), np.float32)
        if params.slub_rate <= 0:
            return prof
        has = rng.random(n_threads) < params.slub_rate
        bumps = _smooth_noise(rng, (n_threads, length), 0.01, 0.8 * px_per_mm)
        prof += np.where(has[:, None], 0.35 * np.clip(bumps - 1.0, 0, None), 0)
        return prof

    slub_warp = slubs(ni, height)  # indexed [thread, y]
    slub_weft = slubs(nj, width)  # indexed [thread, x]
    hw_warp = 0.5 * w_warp[i0] * slub_warp[i0, Y.astype(np.int32)]
    hw_weft = 0.5 * w_weft[j0] * slub_weft[j0, X.astype(np.int32)]

    a_warp = np.clip(1 - (np.abs(t) / hw_warp) ** 2, 0, 1)
    a_weft = np.clip(1 - (np.abs(s) / hw_weft) ** 2, 0, 1)
    along_warp = np.cos(np.pi * s) ** 0.6  # warp dips where it goes under the weft
    along_weft = np.cos(np.pi * t) ** 0.6

    if params.pattern == "twill":
        warp_top = ((i - j) % 3) < 2
    else:
        warp_top = ((i + j) % 2) == 0

    shade_warp = np.sqrt(a_warp) * (0.55 + 0.45 * along_warp)
    shade_weft = np.sqrt(a_weft) * (0.55 + 0.45 * along_weft)

    fib_v = _smooth_noise(rng, (height, width), 0.5, 0.25 * px_per_mm)
    fib_h = _smooth_noise(rng, (height, width), 0.25 * px_per_mm, 0.5)
    shade_warp *= 1 + 0.22 * params.fibre * fib_v
    shade_weft *= 1 + 0.22 * params.fibre * fib_h

    dye_warp = 1 + 0.06 * rng.standard_normal(ni).astype(np.float32)
    dye_weft = 1 + 0.06 * rng.standard_normal(nj).astype(np.float32)
    warp_col = np.broadcast_to(np.array(params.warp_bgr, np.float32), (ni, 3)).copy()
    if params.zari_every > 0:
        warp_col[:: params.zari_every] = (60, 175, 215)  # gold zari
    warp_rgb = warp_col[i0] * dye_warp[i0][..., None]
    weft_rgb = np.array(params.weft_bgr, np.float32)[None, None] * dye_weft[j0][..., None]

    top_is_warp = warp_top & (a_warp > 0) | (~warp_top & (a_weft <= 0) & (a_warp > 0))
    top_is_weft = ~top_is_warp & (a_weft > 0)
    out = np.where(top_is_warp[..., None], warp_rgb * shade_warp[..., None],
                   np.where(top_is_weft[..., None], weft_rgb * shade_weft[..., None], weft_rgb * 0.18))

    # loose lint specks
    specks = (rng.random((height, width)) > 0.9995).astype(np.float32)
    specks = cv2.GaussianBlur(specks, (0, 0), 0.8) * 255
    out = out + specks[..., None] * 0.6
    return np.clip(out, 0, 255).astype(np.uint8)


@dataclass
class Scene:
    image: np.ndarray  # BGR scene in "paper space"
    px_per_mm: float
    tag_offset_mm: tuple[float, float]
    piece_id: str


def compose_scene(cloth: np.ndarray, piece_id: str, url: str, px_per_mm: float,
                  tag_offset_mm: tuple[float, float], geom: TagGeometry = GEOMETRY,
                  label: bool = True) -> Scene:
    """Place a rendered tag on the cloth. The window is a hole, so the cloth shows through."""
    tag = render_tag(piece_id, url, px_per_mm, geom)
    out = cloth.copy()
    ox, oy = round(tag_offset_mm[0] * px_per_mm), round(tag_offset_mm[1] * px_per_mm)
    th, tw = tag.shape[:2]
    alpha = tag[..., 3:4].astype(np.float32) / 255.0
    # soft shadow cast by the paper onto the cloth around the cut edge
    shadow = cv2.GaussianBlur(tag[..., 3].astype(np.float32) / 255.0, (0, 0), 0.25 * px_per_mm)
    region = out[oy:oy + th, ox:ox + tw].astype(np.float32)
    region *= (1 - 0.35 * shadow * (1 - alpha[..., 0]))[..., None]
    region = region * (1 - alpha) + tag[..., :3].astype(np.float32) * alpha
    out[oy:oy + th, ox:ox + tw] = np.clip(region, 0, 255).astype(np.uint8)
    if label:
        h = out.shape[0]
        fs = px_per_mm * 0.07
        org = (round(1.5 * px_per_mm), h - round(1.8 * px_per_mm))
        cv2.putText(out, SYNTHETIC_LABEL, org, cv2.FONT_HERSHEY_SIMPLEX, fs, (0, 0, 0), max(2, round(px_per_mm / 6)), cv2.LINE_AA)
        cv2.putText(out, SYNTHETIC_LABEL, org, cv2.FONT_HERSHEY_SIMPLEX, fs, (255, 255, 255), max(1, round(px_per_mm / 14)), cv2.LINE_AA)
    return Scene(out, px_per_mm, tag_offset_mm, piece_id)


@dataclass
class Swatch:
    """A synthetic piece of cloth: its texture plus the parameters that made it."""
    cloth: np.ndarray
    params: WeaveParams
    seed: int
    px_per_mm: float


SCENE_MM = (56.0, 84.0)  # width, height of the cloth patch around the tag
TAG_OFFSET_MM = ((SCENE_MM[0] - GEOMETRY.width_mm) / 2, (SCENE_MM[1] - GEOMETRY.height_mm) / 2)


def make_swatch(seed: int, params: WeaveParams | None = None, px_per_mm: float = 32.0) -> Swatch:
    if params is None:
        params = HANDLOOM_PRESETS[seed % len(HANDLOOM_PRESETS)]
    w, h = round(SCENE_MM[0] * px_per_mm), round(SCENE_MM[1] * px_per_mm)
    return Swatch(weave_texture(h, w, px_per_mm, params, seed), params, seed, px_per_mm)


def same_design_impostor(swatch: Swatch, seed: int) -> Swatch:
    """Same weave parameters, different random seed: the hardest impostor."""
    return make_swatch(seed, swatch.params, swatch.px_per_mm)


def scene_for(swatch: Swatch, piece_id: str, url: str, label: bool = True) -> Scene:
    return compose_scene(swatch.cloth, piece_id, url, swatch.px_per_mm, TAG_OFFSET_MM, label=label)


# --------------------------------------------------------------------------- capture simulation

@dataclass(frozen=True)
class CaptureSpec:
    tilt_x_deg: float = 0.0
    tilt_y_deg: float = 0.0
    roll_deg: float = 0.0
    scale: float = 1.0
    blur_sigma: float = 0.0
    gain: float = 1.0
    bias: float = 0.0
    noise_sigma: float = 0.0
    jpeg_quality: int = 92
    lighting: str = "daylight"
    shift_px: tuple[float, float] = (0.0, 0.0)
    out_size: tuple[int, int] = (2250, 3000)  # (w, h) — 3:4 portrait phone photo


def random_capture_spec(rng: np.random.Generator, lighting: str | None = None,
                        out_size: tuple[int, int] = (2250, 3000), strength: float = 1.0) -> CaptureSpec:
    return CaptureSpec(
        tilt_x_deg=float(rng.uniform(-15, 15) * strength),
        tilt_y_deg=float(rng.uniform(-15, 15) * strength),
        roll_deg=float(rng.uniform(-25, 25) * strength),
        scale=float(rng.uniform(0.92, 1.12)),
        blur_sigma=float(rng.uniform(0.0, 1.0) * strength),
        gain=float(rng.uniform(0.85, 1.15)),
        bias=float(rng.uniform(-15, 15)),
        noise_sigma=float(rng.uniform(1.0, 4.0) * strength),
        jpeg_quality=int(rng.integers(72, 96)),
        lighting=lighting or str(rng.choice(LIGHTING)),
        shift_px=(float(rng.uniform(-60, 60)), float(rng.uniform(-60, 60))),
        out_size=out_size,
    )


def capture_homography(scene_wh: tuple[int, int], spec: CaptureSpec) -> np.ndarray:
    """Scene (paper) pixels -> photo pixels for a camera tilted over the plane."""
    sw, sh = scene_wh
    ow, oh = spec.out_size
    f = 1.4 * max(ow, oh)
    rx, ry, rz = np.deg2rad([spec.tilt_x_deg, spec.tilt_y_deg, spec.roll_deg])
    Rx = np.array([[1, 0, 0], [0, np.cos(rx), -np.sin(rx)], [0, np.sin(rx), np.cos(rx)]])
    Ry = np.array([[np.cos(ry), 0, np.sin(ry)], [0, 1, 0], [-np.sin(ry), 0, np.cos(ry)]])
    Rz = np.array([[np.cos(rz), -np.sin(rz), 0], [np.sin(rz), np.cos(rz), 0], [0, 0, 1]])
    R = Rz @ Ry @ Rx
    K = np.array([[f, 0, ow / 2 + spec.shift_px[0]], [0, f, oh / 2 + spec.shift_px[1]], [0, 0, 1]])
    P = np.column_stack([R[:, 0], R[:, 1], [0, 0, f]])
    S = np.diag([spec.scale, spec.scale, 1.0])
    T = np.array([[1, 0, -sw / 2], [0, 1, -sh / 2], [0, 0, 1]])
    return K @ P @ S @ T


def simulate_capture(scene: Scene, spec: CaptureSpec, seed: int = 0) -> bytes:
    """Render a JPEG 'phone photo' of the scene."""
    rng = np.random.default_rng(seed & 0xFFFFFFFF)  # any int, including negatives
    img = scene.image
    sh, sw = img.shape[:2]
    ow, oh = spec.out_size
    H = capture_homography((sw, sh), spec)
    table = np.full((oh, ow, 3), (170, 180, 190), np.uint8)
    warped = cv2.warpPerspective(img, H, (ow, oh), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
    mask = cv2.warpPerspective(np.full((sh, sw), 255, np.uint8), H, (ow, oh), flags=cv2.INTER_LINEAR)
    photo = np.where(mask[..., None] > 127, warped, table).astype(np.float32)

    # lighting / white balance
    yy, xx = np.mgrid[0:oh, 0:ow].astype(np.float32)
    r2 = ((xx - ow / 2) / ow) ** 2 + ((yy - oh / 2) / oh) ** 2
    if spec.lighting == "tube":
        photo *= np.array([1.06, 1.03, 0.90], np.float32)  # cool / green-ish cast (BGR)
        photo = photo * 0.92 + 8
    elif spec.lighting == "flash":
        photo *= (1.18 - 0.9 * r2)[..., None]  # hot centre, fast fall-off
        photo *= np.array([1.0, 1.0, 1.03], np.float32)
    else:  # daylight
        photo *= (1.03 - 0.25 * r2)[..., None]
    photo = photo * spec.gain + spec.bias
    if spec.blur_sigma > 0.05:
        photo = cv2.GaussianBlur(photo, (0, 0), spec.blur_sigma)
    if spec.noise_sigma > 0:
        photo += rng.normal(0, spec.noise_sigma, photo.shape).astype(np.float32)
    photo = np.clip(photo, 0, 255).astype(np.uint8)
    ok, buf = cv2.imencode(".jpg", photo, [cv2.IMWRITE_JPEG_QUALITY, spec.jpeg_quality])
    assert ok
    return buf.tobytes()


def capture(swatch: Swatch, piece_id: str, url: str, spec: CaptureSpec, seed: int = 0) -> bytes:
    return simulate_capture(scene_for(swatch, piece_id, url), spec, seed)


def gentle_spec(**kw) -> CaptureSpec:
    """A mild, mostly frontal capture — good for enrollment fixtures."""
    return replace(CaptureSpec(tilt_x_deg=3, tilt_y_deg=-2, roll_deg=4, noise_sigma=1.5, jpeg_quality=92), **kw)
