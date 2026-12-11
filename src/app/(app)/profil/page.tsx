import type { Metadata } from "next";
import PageHead from "@/components/app/PageHead";
import ProfileForm from "./ProfileForm";
import AccountActions from "./AccountActions";
import { requireProfile } from "@/lib/auth";
import { date, displayPhone, ROLE_LABEL } from "@/lib/format";

export const metadata: Metadata = { title: "Profil" };

export default async function ProfilPage({ searchParams }: PageProps<"/profil">) {
  const { profile } = await requireProfile("/profil");
  const sp = await searchParams;
  const isNew = sp.baru === "1" || !profile.name;
  const n = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/app";
  return (
    <>
      <PageHead title={isNew ? "Lengkapi akun" : "Profil"} sub={isNew ? "Satu langkah lagi: isi nama panggilanmu." : "Data akun dan pengaturan."} />
      <div className="split">
        <ProfileForm name={profile.name} isNew={isNew} next={n} />
        <div className="card">
          <dl className="kv">
            <dt>Nomor HP</dt><dd>{displayPhone(profile.phone) || "-"}</dd>
            <dt>Peran</dt><dd>{ROLE_LABEL[profile.role]}</dd>
            <dt>Lokasi kos</dt><dd>{profile.kos_lat != null ? "Sudah ditandai" : "Belum ditandai"}</dd>
            <dt>Bergabung</dt><dd>{date(profile.created_at)}</dd>
          </dl>
          <p className="muted" style={{ marginTop: 12 }}>Peran mitra didapat setelah drop point disetujui. Peran pengepul diberikan admin.</p>
          <AccountActions />
        </div>
      </div>
    </>
  );
}
