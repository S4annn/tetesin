import PageHead from "@/components/app/PageHead";
import ProfileForm from "./ProfileForm";
import AccountActions from "./AccountActions";
import { requireProfile } from "@/lib/auth";
import { date, displayPhone, labels } from "@/lib/format";
import { getT } from "@/lib/i18n.server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Profil", "Profile") };
}

export default async function ProfilPage({ searchParams }: PageProps<"/profil">) {
  const { profile, user } = await requireProfile("/profil");
  const { lang, t } = await getT();
  const sp = await searchParams;
  // Akun Google membawa nama dari Google; dipakai sebagai isian awal saja.
  const meta = user.user_metadata ?? {};
  const suggested = String(meta.full_name ?? meta.name ?? "").trim().slice(0, 40);
  const isNew = sp.baru === "1" || !profile.name;
  const n = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/app";
  return (
    <>
      <PageHead title={isNew ? t("Lengkapi akun", "Finish your account") : t("Profil", "Profile")} sub={isNew ? t("Satu langkah lagi: isi nama panggilanmu.", "One more step: tell us what to call you.") : t("Data akun dan pengaturan.", "Account details and settings.")} />
      <div className="split">
        <ProfileForm name={profile.name || suggested} isNew={isNew} next={n} />
        <div className="card">
          <dl className="kv">
            {user.email && <><dt>Email</dt><dd>{user.email}</dd></>}
            {(profile.phone || !user.email) && <><dt>{t("Nomor HP", "Phone number")}</dt><dd>{displayPhone(profile.phone) || "-"}</dd></>}
            <dt>{t("Peran", "Role")}</dt><dd>{labels(lang).role[profile.role]}</dd>
            <dt>{t("Lokasi kos", "Home location")}</dt><dd>{profile.kos_lat != null ? t("Sudah ditandai", "Marked") : t("Belum ditandai", "Not marked yet")}</dd>
            <dt>{t("Bergabung", "Joined")}</dt><dd>{date(profile.created_at, lang)}</dd>
          </dl>
          <p className="muted" style={{ marginTop: 12 }}>{t("Peran mitra didapat setelah drop point disetujui. Peran pengepul diberikan admin.", "You become a partner once your drop point is approved. An admin assigns the collector role.")}</p>
          <AccountActions />
        </div>
      </div>
    </>
  );
}
