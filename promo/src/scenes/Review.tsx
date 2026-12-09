import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";
import { Headline, Icon, Logo } from "../ui";

const ANSWER = ["Free", "tomorrow?", "Let's", "grab", "a", "coffee!"];
const BANK = ["a", "Let's", "coffee!", "Free", "grab", "tomorrow?"]; // shuffled
const TAP_AT = [30, 42, 54, 66, 78, 90]; // frame each answer word is tapped
const WIN = 102;
const COLORS = ["#2563eb", "#f97316", "#22c55e", "#facc15", "#db2777"];

const rnd = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };

export const Review: React.FC = () => {
  const f = useCurrentFrame();
  const tapped = TAP_AT.filter((t) => f >= t).length;
  const won = f >= WIN;
  const streakPop = interpolate(f, [WIN, WIN + 8, WIN + 22], [1, 1.35, 1], C);
  return (
    <AbsoluteFill style={{ fontFamily: sans }}>
      <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, display: "flex", alignItems: "center", width: 660 }}>
        <Headline at={6} color={T.org} kicker="Review" title={<>Save it.<br />Learn it.</>} sub="Practise your saved sentences with quick exercises. Keep the streak going." />
      </div>
      <div style={{
        position: "absolute", right: 110, top: 150, width: 960, padding: 30, borderRadius: 22, background: T.bg, border: `1px solid ${T.line}`, boxShadow: T.shadowLg, color: T.text,
        translate: interpolate(f, [0, 22], ["0px 80px", "0px 0px"], { ...C, easing: out }), opacity: interpolate(f, [0, 14], [0, 1], C),
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 700, color: T.chat }}><Logo size={36} />Review</span>
          <span style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 18px 8px 14px", borderRadius: 14, color: "#fff", fontSize: 26, fontWeight: 800, borderBottom: "4px solid #c2410c",
            background: "linear-gradient(180deg,#fb923c,#f97316)", boxShadow: "0 6px 18px rgba(249,115,22,.45)", scale: String(streakPop) }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="#fde047" stroke="#fff7ed" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ translate: `0px ${Math.sin(f / 3) * 1.5}px` }}>
              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
            </svg>
            {won ? 5 : 4}
          </span>
        </div>
        <div style={{ marginTop: 26, fontSize: 20, fontWeight: 700, color: T.sub, letterSpacing: ".06em", textTransform: "uppercase" }}>Put the words in order</div>
        <div style={{ marginTop: 8, fontSize: 32, fontWeight: 600 }}>Mai rảnh không? Đi cà phê nha!</div>
        <div style={{ marginTop: 22, minHeight: 84, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, padding: "14px 18px", borderRadius: 14,
          border: `2px ${won ? "solid" : "dashed"} ${won ? T.sheet : T.line}`, background: won ? "#f0fdf4" : T.bg }}>
          {ANSWER.slice(0, tapped).map((w, i) => (
            <span key={w} style={{ padding: "8px 18px", borderRadius: 12, background: T.ctint, border: `1px solid ${T.chat}44`, fontSize: 30, fontWeight: 600, color: T.chat,
              scale: interpolate(f, [TAP_AT[i], TAP_AT[i] + 10], [0.7, 1], { ...C, easing: spring }) }}>{w}</span>
          ))}
        </div>
        <div style={{ marginTop: 22, display: "flex", flexWrap: "wrap", gap: 12 }}>
          {BANK.map((w) => (
            <span key={w} style={{ padding: "8px 18px", borderRadius: 12, fontSize: 30, fontWeight: 600, border: `1px solid ${T.line}`, borderBottom: `4px solid ${T.line}`,
              background: T.bg, opacity: f >= TAP_AT[ANSWER.indexOf(w)] ? 0.18 : 1 }}>{w}</span>
          ))}
        </div>
        <div style={{ marginTop: 26, display: "flex", gap: 12, height: 56, opacity: interpolate(f, [WIN + 6, WIN + 16], [0, 1], C), translate: interpolate(f, [WIN + 6, WIN + 20], ["0px 20px", "0px 0px"], { ...C, easing: out }) }}>
          {[["Again", "#ef4444"], ["Hard", T.org], ["Good", T.sheet], ["Easy", T.chat]].map(([l, c]) => (
            <span key={l} style={{ flex: 1, display: "grid", placeItems: "center", borderRadius: 12, fontSize: 24, fontWeight: 700, color: l === "Good" ? "#fff" : c, background: l === "Good" ? c : T.bg, border: `2px solid ${c}`,
              scale: l === "Good" ? String(interpolate(f, [WIN + 24, WIN + 28, WIN + 34], [1, 0.92, 1], C)) : "1" }}>{l}</span>
          ))}
        </div>
      </div>
      {won && Array.from({ length: 28 }, (_, i) => {
        const t = f - WIN, a = rnd(i) * Math.PI, d = 140 + rnd(i + 50) * 260;
        const x = 1700 - 480 + Math.cos(a) * d * (1 - Math.exp(-t / 6)), y = 330 - Math.sin(a) * d * 0.7 * (1 - Math.exp(-t / 6)) + t * t * 0.9;
        return <i key={i} style={{ position: "absolute", left: x, top: y, width: 14, height: 20, borderRadius: 4, background: COLORS[i % 5], rotate: `${t * (rnd(i + 9) * 24 - 12)}deg`, opacity: interpolate(t, [20, 40], [1, 0], C) }} />;
      })}
      {won && (
        <div style={{ position: "absolute", right: 70, bottom: 70, display: "flex", alignItems: "center", gap: 10, padding: "12px 22px", borderRadius: 999, background: T.text, color: "#fff", fontSize: 22, fontWeight: 600,
          opacity: interpolate(f, [WIN + 10, WIN + 20], [0, 1], C), scale: interpolate(f, [WIN + 10, WIN + 26], [0.7, 1], { ...C, easing: spring }) }}>
          <Icon name="check" size={22} /> Back when it's due
        </div>
      )}
    </AbsoluteFill>
  );
};
