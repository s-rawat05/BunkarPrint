import numpy as np

from app.vision import synth


def test_texture_is_deterministic_per_seed():
    p = synth.HANDLOOM_PRESETS[0]
    a = synth.weave_texture(200, 200, 28, p, seed=5)
    b = synth.weave_texture(200, 200, 28, p, seed=5)
    c = synth.weave_texture(200, 200, 28, p, seed=6)
    assert np.array_equal(a, b)
    assert not np.array_equal(a, c)


def test_same_design_impostor_keeps_parameters(swatch):
    twin = synth.same_design_impostor(swatch, 1234)
    assert twin.params == swatch.params
    assert twin.seed != swatch.seed
    assert twin.cloth.shape == swatch.cloth.shape
    assert not np.array_equal(twin.cloth, swatch.cloth)


def test_capture_is_jpeg_and_scene_is_labelled(swatch):
    scene = synth.scene_for(swatch, "BP-7K3Q9X", "https://x/v/BP-7K3Q9X")
    unlabelled = synth.scene_for(swatch, "BP-7K3Q9X", "https://x/v/BP-7K3Q9X", label=False)
    assert not np.array_equal(scene.image, unlabelled.image), "scene must carry the synthetic label"
    jpg = synth.simulate_capture(scene, synth.CaptureSpec(out_size=(900, 1200), scale=0.4))
    assert jpg[:3] == b"\xff\xd8\xff"


def test_random_capture_spec_ranges():
    rng = np.random.default_rng(0)
    for _ in range(50):
        s = synth.random_capture_spec(rng)
        assert abs(s.tilt_x_deg) <= 15 and abs(s.tilt_y_deg) <= 15
        assert s.lighting in synth.LIGHTING
        assert 70 <= s.jpeg_quality <= 96
