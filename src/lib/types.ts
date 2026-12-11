export type Role = "kos" | "mitra" | "pengepul" | "admin";
export type Grade = "A" | "B";
export type DepositStatus = "menunggu" | "diterima" | "ditolak" | "kedaluwarsa";
export type DropPointStatus = "menunggu" | "aktif" | "nonaktif" | "ditolak";
export type RequestStatus = "menunggu" | "disetujui" | "ditolak";
export type PayoutStatus = "diajukan" | "dibayar" | "ditolak";
export type PayoutMethod = "ewallet" | "pulsa" | "voucher";

export interface Profile {
  id: string;
  phone: string | null;
  name: string;
  role: Role;
  kos_lat: number | null;
  kos_lng: number | null;
  created_at: string;
}

export interface Settings {
  price_per_liter: number;
  depositor_share: number;
  mitra_share: number;
  grade_b_factor: number;
  rupiah_per_point: number;
  max_liters_per_day: number;
  max_pending_deposits: number;
  min_payout_points: number;
}

export interface DropPoint {
  id: string;
  owner_id: string | null;
  name: string;
  address: string;
  hours: string;
  open_24h: boolean;
  lat: number;
  lng: number;
  capacity_liters: number;
  fill_liters: number;
  status: DropPointStatus;
  review_note?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface NearDropPoint extends Pick<DropPoint, "id" | "name" | "address" | "hours" | "open_24h" | "lat" | "lng" | "capacity_liters" | "fill_liters"> {
  distance_m: number;
}

export interface Deposit {
  id: string;
  code: string;
  user_id: string;
  drop_point_id: string;
  liters_claimed: number;
  grade_claimed: Grade;
  status: DepositStatus;
  liters_verified: number | null;
  grade_verified: Grade | null;
  points: number | null;
  reject_reason: string | null;
  created_at: string;
  verified_at: string | null;
  expires_at: string;
}

export interface LedgerRow {
  id: number;
  delta: number;
  reason: "setoran" | "bagian_mitra" | "pencairan" | "pencairan_batal" | "koreksi_admin";
  note: string | null;
  created_at: string;
}

export interface Payout {
  id: string;
  user_id: string;
  points: number;
  method: PayoutMethod;
  target: string;
  status: PayoutStatus;
  admin_note: string | null;
  created_at: string;
  processed_at: string | null;
}

export interface Pickup {
  id: string;
  drop_point_id: string;
  collector_id: string;
  liters: number;
  price_per_liter: number;
  note: string | null;
  created_at: string;
}

export interface RoleRequest {
  id: string;
  user_id: string;
  role: Role;
  note: string;
  status: RequestStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface AdminOverview {
  drop_points_pending: number;
  payouts_pending: number;
  payouts_pending_points: number;
  roles_pending: number;
  deposits_pending: number;
  deposits_overdue: number;
  users: number;
  drop_points_active: number;
  liters_accepted: number;
  points_outstanding: number;
}

export interface AdminLogRow {
  id: number;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  note: string | null;
  detail: Record<string, unknown>;
  created_at: string;
}
