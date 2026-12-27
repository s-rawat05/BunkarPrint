"""On synthetic textures: genuine captures must beat every impostor, including a same-design twin."""

from app.config import Thresholds
from app.vision.features import fingerprint_sha256, from_npz_bytes, to_npz_bytes
from app.vision.match import (
    VERDICT_AUTHENTIC,
    VERDICT_INCONCLUSIVE,
    VERDICT_MISMATCH,
    decide,
    match,
    match_best,
)


def _refs(s):
    assert all(e.ok for e in s.enroll), [e.reasons for e in s.enroll]
    return [e.features for e in s.enroll]


def test_genuine_scores_exceed_accept_threshold(synth_set):
    refs = _refs(synth_set)
    t = Thresholds()
    for g in synth_set.genuine:
        assert g.ok, g.reasons
        assert match_best(g.features, refs).inliers >= t.t_accept


def test_impostors_fall_below_reject_threshold(synth_set):
    refs = _refs(synth_set)
    t = Thresholds()
    assert synth_set.impostor.ok and synth_set.same_design.ok
    assert match_best(synth_set.impostor.features, refs).inliers < t.t_reject
    assert match_best(synth_set.same_design.features, refs).inliers < t.t_reject


def test_genuine_beats_hardest_impostor(synth_set):
    refs = _refs(synth_set)
    worst_genuine = min(match_best(g.features, refs).inliers for g in synth_set.genuine)
    best_impostor = max(match_best(x.features, refs).inliers for x in (synth_set.impostor, synth_set.same_design))
    assert worst_genuine > 10 * max(best_impostor, 1)


def test_enrollment_captures_match_each_other(synth_set):
    refs = _refs(synth_set)
    for i in range(len(refs)):
        for j in range(i + 1, len(refs)):
            assert match(refs[i], refs[j]).inliers >= Thresholds().t_accept


def test_match_result_reports_counts(synth_set):
    r = match(synth_set.genuine[0].features, synth_set.enroll[0].features)
    s = r.summary()
    assert s["inliers"] == len(r.pts_a) == len(r.pts_b)
    assert 0 < s["inlier_ratio"] <= 1
    assert s["keypoints_query"] > 500


def test_decide_bands():
    t = Thresholds(t_accept=40, t_reject=15)
    assert decide(40, t) == VERDICT_AUTHENTIC
    assert decide(39, t) == VERDICT_INCONCLUSIVE
    assert decide(15, t) == VERDICT_INCONCLUSIVE
    assert decide(14, t) == VERDICT_MISMATCH


def test_features_roundtrip_and_hash(synth_set):
    f = synth_set.enroll[0].features
    blob = to_npz_bytes(f)
    g = from_npz_bytes(blob)
    assert g.kp.shape == f.kp.shape and g.desc.dtype.name == "float16"
    assert fingerprint_sha256([blob]) == fingerprint_sha256([to_npz_bytes(g)])
    assert len(fingerprint_sha256([blob])) == 64
