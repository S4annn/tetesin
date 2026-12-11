import { ImageResponse } from "next/og";

export const alt = "Tetesin: setetes jelantah, jadi poin";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(180deg,#0e1330 0%,#1b1f4c 40%,#4a3058 65%,#eb9a55 100%)", color: "#fff" }}>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 800 }}>Tetesin<span style={{ color: "#ffb648" }}>.</span></div>
        <div style={{ display: "flex", fontSize: 96, fontWeight: 700, letterSpacing: -3, marginTop: 24 }}>Setetes jelantah, jadi <span style={{ color: "#ffb648", marginLeft: 24 }}>poin.</span></div>
        <div style={{ fontSize: 34, opacity: 0.85, marginTop: 24 }}>Setor minyak goreng bekas ke drop point terdekat.</div>
      </div>
    ),
    size,
  );
}
