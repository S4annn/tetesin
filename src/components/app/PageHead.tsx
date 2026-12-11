import { num } from "@/lib/format";
import { getT } from "@/lib/i18n.server";

export default async function PageHead({ title, sub, points }: { title: string; sub?: string; points?: number | null }) {
  const { t } = await getT();
  return (
    <div className="mhead">
      <div><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</div>
      {points != null && <div className="tools"><span className="pill"><i />{num(points)} {t("poin", "points")}</span></div>}
    </div>
  );
}
