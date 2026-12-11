import Link from "next/link";
import SiteFooter from "./SiteFooter";

export default function LegalShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="lnav"><div className="wrap">
        <Link className="brand" href="/">Tetesin<b>.</b></Link>
        <Link className="btn sm" href="/masuk" style={{ marginLeft: "auto" }}>Masuk</Link>
      </div></header>
      <main className="legal">{children}</main>
      <SiteFooter />
    </>
  );
}
