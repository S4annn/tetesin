import { describe, expect, it } from "vitest";
import { distance, normalizePhone, pointsFor, displayPhone } from "./format";
import type { Settings } from "./types";

const s: Settings = {
  price_per_liter: 7000, depositor_share: 70, mitra_share: 15, grade_b_factor: 0.8,
  rupiah_per_point: 10, max_liters_per_day: 10, max_pending_deposits: 5, min_payout_points: 1000,
};

describe("pointsFor", () => {
  it("sama dengan hitungan database (uji SQL: 1,4 L grade B = 548)", () => {
    expect(pointsFor(1.4, "B", 70, s)).toBe(548);
    expect(pointsFor(1.4, "B", 15, s)).toBe(117);
  });
  it("grade A tanpa potongan", () => expect(pointsFor(1, "A", 70, s)).toBe(490));
});

describe("normalizePhone", () => {
  it.each([
    ["081234567890", "+6281234567890"],
    ["+62 812-3456-7890", "+6281234567890"],
    ["6281234567890", "+6281234567890"],
  ])("%s", (a, b) => expect(normalizePhone(a)).toBe(b));
  it.each(["12345", "021123456", "0812", "08123456789012345"])("menolak %s", (a) => expect(normalizePhone(a)).toBeNull());
  it("tampil kembali sebagai 08", () => expect(displayPhone("+6281234567890")).toBe("081234567890"));
});

describe("distance", () => {
  it("meter dan kilometer", () => {
    expect(distance(83)).toBe("83 m");
    expect(distance(1530)).toBe("1,5 km");
  });
});
