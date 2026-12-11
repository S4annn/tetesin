import PageHead from "@/components/app/PageHead";
import ProfileForm from "./ProfileForm";
import AccountActions from "./AccountActions";
import RoleRequestForm from "./RoleRequestForm";
import PhoneForm from "./PhoneForm";
import { loadSettings } from "@/lib/settings.server";
import type { RoleRequest } from "@/lib/types";
import { nameFromMeta, requireProfile } from "@/lib/auth";
import { date, dateTime, displayPhone, labels } from "@/lib/format";
import { getT } from "@/lib/i18n.server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Profil", "Profile") };
}

export default async function ProfilPage({ searchParams }: PageProps<"/profil">) {
  const { supabase, profile, user } = await requireProfile("/profil");
  const { lang, t } = await getT();
  const sp = await searchParams;
  // Akun Google membawa nama dari Google; dipakai sebagai isian awal saja.
  const suggested = nameFromMeta(user.user_metadata);
  const isNew = sp.baru === "1" || !profile.name;
  const canApply = profile.role === "kos" || profile.role === "mitra";
  const rq = canApply ? await supabase.from("role_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1) : null;
  const req = ((rq?.error ? null : rq?.data?.[0]) ?? null) as RoleRequest | null;
  const n = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/app";
  // Isian nomor HP muncul setelah pembaruan database anti-kecurangan dijalankan.
  const st = await loadSettings();
  const phoneLive = st.live && st.settings.pickup_tolerance_pct != null;
  return (
    <>
      <PageHead title={isNew ? t("Lengkapi akun", "Finish your account") : t("Profil", "Profile")} sub={isNew ? t("Satu langkah lagi: isi nama panggilanmu.", "One more step: tell us what to call you.") : t("Data akun dan pengaturan.", "Account details and settings.")} />
      <div className="split">
        <div className="stack" style={{ alignContent: "start" }}>
          <ProfileForm userId={user.id} name={profile.name || suggested} isNew={isNew} next={n} />
          {!isNew && phoneLive && <PhoneForm phone={profile.phone} next={!profile.phone && typeof sp.next === "string" ? n : null} />}
        </div>
        <div className="card">
          <dl className="kv">
            {user.email && <><dt>Email</dt><dd>{user.email}</dd></>}
            {(profile.phone || !user.email) && <><dt>{t("Nomor HP", "Phone number")}</dt><dd>{displayPhone(profile.phone) || "-"}</dd></>}
            {profile.payout_number && <><dt>{t("Nomor pencairan", "Cash-out number")}</dt><dd>{t("berakhiran", "ending in")} {profile.payout_number.slice(-4)}</dd></>}
            <dt>{t("Peran", "Role")}</dt><dd>{labels(lang).role[profile.role]}</dd>
            <dt>{t("Lokasi", "Location")}</dt><dd>{profile.kos_lat != null ? t("Sudah ditandai", "Marked") : t("Belum ditandai", "Not marked yet")}</dd>
            <dt>{t("Bergabung", "Joined")}</dt><dd>{date(profile.created_at, lang)}</dd>
          </dl>
          <p className="muted" style={{ marginTop: 12 }}>{t("Peran mitra didapat setelah drop point disetujui. Peran pengepul diberikan admin setelah kamu mengajukan diri.", "You become a partner once your drop point is approved. An admin gives the collector role after you apply.")}</p>
          {canApply && !isNew && (
            <div className="rolebox">
              {req && (
                <p style={{ margin: "0 0 10px" }}>
                  <b>{t("Pengajuan pengepul", "Collector request")}</b> <span className={`tag ${req.status === "disetujui" ? "ok" : req.status === "ditolak" ? "red" : "wait"}`}>{labels(lang).request[req.status]}</span><br />
                  <span className="muted">{t("Dikirim", "Sent")} {date(req.created_at, lang)}{req.status === "menunggu" ? t(". Admin akan meninjaunya.", ". An admin will review it.") : ""}</span>
                  {req.review_note && <span className={`rnote ${req.status === "disetujui" ? "ok" : "red"}`}><b>{t("Catatan admin", "Admin note")}{req.reviewed_at ? ` · ${dateTime(req.reviewed_at, lang)}` : ""}</b>{req.review_note}</span>}
                </p>
              )}
              {req?.status !== "menunggu" && <RoleRequestForm />}
            </div>
          )}
          <AccountActions />
        </div>
      </div>
    </>
  );
}
