import { num } from "@/lib/format";

export default function PageHead({ title, sub, points }: { title: string; sub?: string; points?: number | null }) {
  return (
    <div className="mhead">
      <div><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</div>
      {points != null && <div className="tools"><span className="pill"><i />{num(points)} poin</span></div>}
    </div>
  );
}
