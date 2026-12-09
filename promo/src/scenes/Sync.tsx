import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";
import { Headline, Icon } from "../ui";

const COLS = [["Time", 170], ["Languages", 150], ["Source", 330], ["Result", 410]] as const;
// One row per language pair: history keeps whatever you write, in any direction.
const ROWS = [
  ["12/07 09:14", "vi → en", "mai rảnh ko, đi cafe với mình nha", "Free tomorrow? Let's grab a coffee!"],
  ["12/07 10:02", "es → en", "¿Me reenvías el archivo?", "Could you resend the file, please?"],
  ["12/07 11:30", "en → ja", "The meeting moved to 3 PM.", "会議は午後3時に変更になりました。"],
  ["12/07 14:45", "en → fr", "Thanks so much for your help!", "Merci beaucoup pour ton aide !"],
  ["12/07 16:20", "de → ko", "Ich melde mich später.", "나중에 다시 연락드릴게요."],
];

export const Sync: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily: sans }}>
      <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, display: "flex", alignItems: "center", width: 640 }}>
        <Headline at={6} color={T.sheet} kicker="Google Sheets sync" title={<>Your history.<br />Your Drive.</>} sub="Every rewrite and saved sentence, in every language, saved to a Sheet in your own Drive — on every device." />
      </div>
      <div style={{
        position: "absolute", right: 90, top: 150, width: 1060, borderRadius: 18, overflow: "hidden", background: T.bg, border: `1px solid ${T.line}`, boxShadow: T.shadowLg,
        translate: interpolate(f, [0, 22], ["120px 0px", "0px 0px"], { ...C, easing: out }), opacity: interpolate(f, [0, 14], [0, 1], C),
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "18px 24px", borderBottom: `1px solid ${T.line}` }}>
          <svg width="30" height="40" viewBox="0 0 30 40"><path d="M0 4a4 4 0 0 1 4-4h16l10 10v26a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill={T.sheet} /><path d="M7 18h16v14H7zM7 25h16M15 18v14" stroke="#fff" strokeWidth="2" fill="none" /></svg>
          <span style={{ fontSize: 24, fontWeight: 600 }}>AI Translate – History</span>
          <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 600, color: T.chat, background: T.ctint, padding: "6px 14px", borderRadius: 999 }}>
            <Icon name="cloud" size={20} /> Synced
          </span>
        </div>
        <div style={{ display: "flex", background: "#f8f9fa", fontSize: 18, fontWeight: 600, color: T.sub }}>
          {COLS.map(([n, w]) => <div key={n} style={{ width: w, padding: "12px 16px", borderRight: `1px solid ${T.line}`, borderBottom: `1px solid ${T.line}` }}>{n}</div>)}
        </div>
        {ROWS.map((r, i) => {
          const at = 26 + i * 14;
          return (
            <div key={r[0]} style={{ display: "flex", fontSize: 20, opacity: interpolate(f, [at, at + 8], [0, 1], C),
              background: `rgba(24,128,56,${interpolate(f, [at, at + 6, at + 30], [0, 0.14, 0], C)})`,
              translate: interpolate(f, [at, at + 14], ["0px -16px", "0px 0px"], { ...C, easing: out }) }}>
              {COLS.map(([n, w], j) => (
                <div key={n} style={{ width: w, padding: "16px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", borderRight: `1px solid ${T.line}`, borderBottom: `1px solid ${T.line}`, color: j < 2 ? T.sub : T.text }}>{r[j]}</div>
              ))}
            </div>
          );
        })}
        <div style={{ height: 60 }} />
      </div>
      <div style={{ position: "absolute", right: 140, bottom: 90, display: "flex", gap: 16 }}>
        {["Laptop", "Work PC", "Home Mac"].map((d, i) => (
          <span key={d} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 20px", borderRadius: 999, background: T.bg, border: `1px solid ${T.line}`, boxShadow: T.shadowLg, fontSize: 20, fontWeight: 600,
            opacity: interpolate(f, [100 + i * 6, 108 + i * 6], [0, 1], C), scale: interpolate(f, [100 + i * 6, 116 + i * 6], [0.6, 1], { ...C, easing: spring }) }}>
            <Icon name="check" size={20} color={T.sheet} /> {d}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};
