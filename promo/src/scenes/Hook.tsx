import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";


// Idioms in several of the 16 languages: the confusing bit is never just English.
const PHRASES = [
  { t: "take it with a grain of salt", x: 140, y: 170, d: 0 },
  { t: "猿も木から落ちる", x: 1330, y: 150, d: 5 },
  { t: "avoir le cafard", x: 1400, y: 320, d: 10 },
  { t: "눈치가 빠르다", x: 330, y: 320, d: 15 },
  { t: "estar en las nubes", x: 230, y: 820, d: 20 },
  { t: "Tomaten auf den Augen", x: 1250, y: 800, d: 25 },
  { t: "เกรงใจ", x: 820, y: 930, d: 30 },
];

export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily: sans }}>
      {PHRASES.map((p) => (
        <div key={p.t} style={{
          position: "absolute", left: p.x, top: p.y, padding: "14px 26px", borderRadius: 18, background: T.bg, border: `1px solid ${T.line}`, boxShadow: T.shadowLg,
          fontSize: 36, fontWeight: 500, color: T.text,
          opacity: interpolate(f, [p.d, p.d + 12], [0, 1], C),
          scale: interpolate(f, [p.d, p.d + 20], [0.6, 1], { ...C, easing: spring }),
          translate: `0px ${Math.sin((f + p.d * 5) / 18) * 8}px`,
        }}>
          {p.t} <span style={{ color: T.org, fontWeight: 800 }}>?</span>
        </div>
      ))}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        <div style={{ fontSize: 108, fontWeight: 800, letterSpacing: "-.04em", lineHeight: 1.05, color: T.text,
          opacity: interpolate(f, [8, 26], [0, 1], { ...C, easing: out }), translate: interpolate(f, [8, 26], ["0px 50px", "0px 0px"], { ...C, easing: out }) }}>
          Reading in another language?
        </div>
        <div style={{ fontSize: 108, fontWeight: 800, letterSpacing: "-.04em", lineHeight: 1.05, color: T.chat,
          opacity: interpolate(f, [30, 48], [0, 1], { ...C, easing: out }), translate: interpolate(f, [30, 48], ["0px 50px", "0px 0px"], { ...C, easing: out }) }}>
          Stuck on a phrase?
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
