import type { Settings } from "./types";

// Nilai awal yang sama dengan baris default di tabel settings. Dipakai hanya kalau database belum tersambung.
export const DEFAULT_SETTINGS: Settings = {
  price_per_liter: 7000,
  depositor_share: 70,
  mitra_share: 15,
  grade_b_factor: 0.8,
  rupiah_per_point: 10,
  max_liters_per_day: 5,
  max_pending_deposits: 5,
  min_payout_points: 1000,
  pickup_tolerance_pct: 5,
  payout_hold_days: 3,
};

export function split(s: Settings) {
  const depositor = (s.price_per_liter * s.depositor_share) / 100;
  const mitra = (s.price_per_liter * s.mitra_share) / 100;
  return { depositor, mitra, rest: s.price_per_liter - depositor - mitra };
}
