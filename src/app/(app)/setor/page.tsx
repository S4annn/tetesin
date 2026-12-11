import type { Metadata } from "next";
import PageHead from "@/components/app/PageHead";
import SetorForm from "./SetorForm";
import { requireProfile } from "@/lib/auth";
import { loadSettings } from "@/lib/settings.server";
import type { NearDropPoint } from "@/lib/types";

export const metadata: Metadata = { title: "Setor jelantah" };

export default async function SetorPage({ searchParams }: PageProps<"/setor">) {
  const { supabase, profile, user } = await requireProfile("/setor", ["kos", "mitra"]);
  const sp = await searchParams;
  const dp = typeof sp.dp === "string" ? sp.dp : undefined;
  const [{ settings }, near] = await Promise.all([
    loadSettings(),
    supabase.rpc("nearest_drop_points", { p_lat: profile.kos_lat ?? -6.1754, p_lng: profile.kos_lng ?? 106.8272, p_limit: 30 }),
  ]);
  // Drop point milik sendiri tidak bisa dipakai menyetor (database juga menolaknya).
  const own = await supabase.from("drop_points").select("id").eq("owner_id", user.id);
  const ownIds = new Set((own.data ?? []).map((d) => d.id));
  const list = ((near.data ?? []) as NearDropPoint[]).filter((d) => !ownIds.has(d.id));
  return (
    <>
      <PageHead title="Setor jelantah" sub="Buat tiket, bawa botol ke drop point, tunjukkan kode ke penjaga." />
      {near.error ? <div className="err" role="alert">Daftar drop point gagal dimuat. Muat ulang halaman.</div>
        : <SetorForm list={list} settings={settings} initialDp={dp} hasKos={profile.kos_lat != null} />}
    </>
  );
}
