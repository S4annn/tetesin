import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import PageHead from "@/components/app/PageHead";
import SetorForm from "./SetorForm";
import { requireProfile } from "@/lib/auth";
import { loadSettings } from "@/lib/settings.server";
import type { NearDropPoint } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Setor jelantah", "Deposit used oil") };
}

export default async function SetorPage({ searchParams }: PageProps<"/setor">) {
  const { supabase, profile, user } = await requireProfile("/setor", ["kos", "mitra"]);
  const sp = await searchParams;
  const { t } = await getT();
  const dp = typeof sp.dp === "string" ? sp.dp : undefined;
  // Drop point milik sendiri tidak bisa dipakai menyetor (database juga menolaknya).
  const [{ settings, live }, near, own] = await Promise.all([
    loadSettings(),
    supabase.rpc("nearest_drop_points", { p_lat: profile.kos_lat ?? -6.1754, p_lng: profile.kos_lng ?? 106.8272, p_limit: 30 }),
    supabase.from("drop_points").select("id").eq("owner_id", user.id),
  ]);
  const ownIds = new Set((own.data ?? []).map((d) => d.id));
  const all = (near.data ?? []) as NearDropPoint[];
  const list = all.filter((d) => !ownIds.has(d.id));
  const onlyOwn = list.length === 0 && all.length > 0;
  return (
    <>
      <PageHead title={t("Setor jelantah", "Deposit used oil")} sub={t("Buat tiket, bawa botol ke drop point, tunjukkan kode ke penjaga.", "Create a ticket, bring the bottle to the drop point, show the code to the attendant.")} />
      {near.error ? <div className="err" role="alert">{t("Daftar drop point gagal dimuat. Muat ulang halaman.", "Couldn't load drop points. Reload the page.")}</div>
        : <SetorForm list={list} settings={settings} initialDp={dp} hasKos={profile.kos_lat != null} onlyOwn={onlyOwn} needPhone={live && settings.pickup_tolerance_pct != null && !profile.phone} />}
    </>
  );
}
