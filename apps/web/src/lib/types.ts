// Types mirroring the FastAPI responses (services/api/app/services.py, schemas.py).

export type Verdict = "authentic" | "inconclusive" | "mismatch" | "no_record" | "bad_capture";
export type PieceStatus = "draft" | "active" | "flagged" | "revoked";
export type ProductType = "saree" | "dupatta" | "fabric" | "carpet" | "chikankari" | "other";
export type LoomType = "handloom" | "powerloom" | "unknown";

export interface Thresholds {
  T_accept: number;
  T_reject: number;
  source: string;
}

export interface Certificate {
  v: number;
  piece_id: string;
  weaver_id: string;
  cooperative_id: string;
  product_type: string;
  enrolled_at: string;
  fp_sha256: string;
  [key: string]: unknown;
}

export interface AlertOut {
  id: string;
  piece_id: string;
  piece_title?: string;
  type: string;
  details: {
    mismatch_count?: number;
    first_seen?: string;
    last_seen?: string;
    cities?: string[];
    verification_ids?: string[];
    message?: string;
  };
  resolved: boolean;
  created_at: string;
}

export interface PublicWeaver {
  display_name: string | null;
  cluster: string | null;
  locality: string | null;
  craft: string | null;
  years_experience: number | null;
  is_demo: boolean;
  sample_profile: boolean;
}

export interface PiecePublic {
  id: string;
  title: string;
  product_type: ProductType;
  motif: string | null;
  yarn: string | null;
  loom_type: LoomType;
  days_on_loom: number | null;
  status: PieceStatus;
  enrolled_at: string | null;
  is_demo: boolean;
  weaver: PublicWeaver;
  cooperative: { name: string; district: string; gi_authorised_user_no: string | null; is_demo: boolean };
  certificate: Certificate | null;
  signature: string | null;
  flagged: boolean;
  clone_alert: AlertOut | null;
  verification_count: number;
  window_preview_url: string | null;
  synthetic_texture?: boolean;
}

export interface QualityCheck {
  name: "pixel_density" | "perspective" | "sharpness" | "glare" | "darkness" | string;
  passed: boolean;
  value: number;
  threshold: string;
  message: string;
}

export interface QualityReport {
  passed: boolean;
  checks: QualityCheck[];
}

export interface Regularity {
  experimental: boolean;
  validated: boolean;
  label: "machine_like" | "mixed" | "hand_like" | null;
  regularity_index: number;
  spectral_concentration: number;
  peak_fwhm_bins: number | null;
  period_cv: number | null;
  period_cv_horizontal: number | null;
  period_cv_vertical: number | null;
  thread_period_px: { warp: number | null; weft: number | null };
  peaks: [number, number][];
}

export interface MatchSummary {
  inliers: number;
  inlier_ratio: number;
  ratio_test_matches: number;
  after_displacement_gate: number;
  outliers: number;
  keypoints_query: number;
  keypoints_reference: number;
  references?: number;
  best_reference?: number;
  strength_pct?: number | null;
}

export interface VerifyResponse {
  verification_id: string;
  verdict: Verdict;
  reasons: string[];
  inliers: number | null;
  inlier_ratio: number | null;
  thresholds: Thresholds;
  piece_id: string | null;
  piece_id_source: "qr" | "form" | null;
  piece: PiecePublic | null;
  certificate: Certificate | null;
  signature: string | null;
  signature_valid_server: boolean | null;
  regularity: Regularity | null;
  viz_url: string | null;
  fft_url: string | null;
  match: MatchSummary | null;
  quality: QualityReport | null;
  keypoints: number | null;
  clone_radar: { flagged: boolean; mismatch_count: number; alert_id: string | null } | null;
  timings_ms: Record<string, number>;
  is_test: boolean;
  created_at: string;
}

export interface Stats {
  pieces: number;
  pieces_sample: number;
  cooperatives: number;
  weavers: number;
  verifications: number;
  verifications_sample: number;
  authentic: number;
  authentic_rate: number | null;
  mismatches: number;
  clone_alerts: number;
  flagged_pieces: number;
  updated_at: string;
}

export interface PublicKeyInfo {
  alg: "Ed25519";
  public_key_b64: string;
  public_key_pem: string;
  key_id: string;
}

export interface Cooperative {
  id: string;
  name: string;
  district: string;
  gi_authorised_user_no: string | null;
  is_demo: boolean;
}

export interface Weaver {
  id: string;
  display_name: string;
  cluster: string | null;
  locality: string | null;
  craft: string | null;
  years_experience: number | null;
  consent_public: boolean;
  is_demo: boolean;
}

export interface PieceSummary {
  id: string;
  title: string;
  status: PieceStatus;
  product_type: ProductType;
  is_demo: boolean;
  weaver_name: string;
  weaver_cluster: string | null;
  sample_profile: boolean;
  verifications: number;
  captures: number;
  days_on_loom: number | null;
  keypoints: number | null;
  last_verdict: Verdict | null;
  last_inliers: number | null;
  last_strength_pct: number | null;
  last_verified_at: string | null;
  enrolled_at: string | null;
  created_at: string;
}

export interface HourSlot {
  hour: number;
  total: number;
  authentic: number;
  mismatch: number;
  other: number;
}

export interface Dashboard {
  cooperative: Cooperative;
  metrics: {
    pieces_registered: number;
    pieces_draft: number;
    verifications_today: number;
    authentic_rate_30d: number | null;
    verifications_30d: number;
    clone_alerts_open: number;
    clone_alerts_week: number;
  };
  thresholds: Thresholds;
  hourly: HourSlot[];
  quarters: (Omit<HourSlot, "hour"> & { slot: number })[];
  now_hour: number;
  now_minute: number;
  timezone: string;
  recent_pieces: PieceSummary[];
  alerts: AlertOut[];
  hero: {
    piece_id: string;
    title: string;
    status: PieceStatus;
    keypoints: number;
    days_on_loom: number | null;
    weaver_name: string;
    weaver_cluster: string | null;
    sample_profile: boolean;
    is_demo: boolean;
    product_type: ProductType;
    window_preview_url: string | null;
  } | null;
}

export interface CaptureOut {
  id: string;
  synthetic?: boolean;
  n_keypoints: number;
  sharpness: number;
  quality: QualityReport;
  preview_url: string | null;
  created_at: string;
}

export interface CaptureResult {
  accepted: boolean;
  reasons: string[];
  quality: QualityReport | null;
  timings_ms: Record<string, number>;
  markers?: number[];
  qr_piece_id?: string | null;
  capture?: CaptureOut;
  n_keypoints?: number;
  consistency?: { capture_id: string; inliers: number }[];
  consistent?: boolean;
  captures_count?: number;
  thresholds?: Thresholds;
}

export interface FinalizeResult {
  piece: PiecePublic;
  certificate: Certificate;
  signature: string;
  pairwise: { a: string; b: string; inliers: number }[];
}

export interface PieceDetail {
  piece: PiecePublic;
  summary: PieceSummary;
  weaver: { id: string; display_name: string; is_demo: boolean };
  captures: CaptureOut[];
  tag_pdf_path: string;
  verifications: { id: string; verdict: Verdict; inliers: number | null; city: string | null; is_test: boolean; created_at: string; strength_pct: number | null }[];
  alerts: AlertOut[];
  thresholds: Thresholds;
}

export interface LabCompareResult {
  verdict: Verdict | "authentic" | "mismatch" | "inconclusive" | "bad_capture";
  reasons: string[];
  thresholds: Thresholds;
  inliers?: number;
  inlier_ratio?: number;
  match?: MatchSummary;
  strength_pct?: number | null;
  viz_url?: string;
  quality_a?: QualityReport | null;
  quality_b?: QualityReport | null;
  piece_id_a?: string | null;
  piece_id_b?: string | null;
  timings_ms?: Record<string, unknown>;
}

export interface LabRegularityResult {
  ok: boolean;
  reasons?: string[];
  regularity?: Regularity;
  fft_url?: string;
  quality?: QualityReport;
}

export interface SyntheticPairResult {
  kind: "genuine" | "impostor" | "same_design";
  synthetic: true;
  label: string;
  seed: number;
  image_a_url: string;
  image_b_url: string;
  expected: "authentic" | "mismatch";
  result: LabCompareResult;
}

// eval/results*.json (written by eval/run_eval.py)
export interface EvalRate {
  rate: number | null;
  k: number;
  n: number;
}

export interface EvalResults {
  kind: "real" | "synthetic";
  label: string;
  generated_at: string;
  git_commit: string | null;
  dataset: { swatches: number; same_bolt_groups: number; enroll_captures: number; test_captures: number; rejected_captures: number; notes: string };
  thresholds: { T_accept: number; T_reject: number; chosen_by: string };
  counts: { genuine: number; impostor: number; same_bolt: number };
  metrics: {
    eer: number | null;
    eer_threshold: number | null;
    frr_at_far0: number | null;
    far0_threshold: number | null;
    at_thresholds: {
      FAR: EvalRate;
      FRR: EvalRate;
      inconclusive_genuine: EvalRate;
      inconclusive_impostor: EvalRate;
      far_upper_95: number | null;
      far_upper_95_method: string;
    };
    same_bolt: { FAR: EvalRate; far_upper_95: number | null; max_score: number | null } | null;
  };
  roc: { threshold: number; far: number; tpr: number }[];
  score_summary: Record<"genuine" | "impostor" | "same_bolt", { min: number; median: number; max: number; n: number } | null>;
  histogram: { bin_edges: number[]; genuine: number[]; impostor: number[]; same_bolt: number[] };
  by_lighting: { lighting: string; n_genuine: number; FRR: EvalRate; median_score: number | null }[];
  baseline_qr_only: { copied_tag_accept_rate: number; note: string };
  regularity: null | { validated: boolean; n: number; cv_accuracy: number | null; ci95: [number, number] | null; note: string };
  plots: Record<string, string>;
}
