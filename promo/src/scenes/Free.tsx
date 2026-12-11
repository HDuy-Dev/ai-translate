import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";
import { Icon } from "../ui";

const CARDS = [
  { icon: "zap", title: "Instant", sub: "Translate right away, no setup", c: T.chat },
  { icon: "key", title: "Smart AI", sub: "Free AI key, meaning that fits", c: T.org },
  { icon: "check", title: "Private", sub: "No ads, no tracking, no servers of ours", c: T.sheet },
];

export const Free: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily: sans, alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: "-.04em", color: T.text, position: "relative",
        opacity: interpolate(f, [0, 16], [0, 1], { ...C, easing: out }), translate: interpolate(f, [0, 16], ["0px 40px", "0px 0px"], { ...C, easing: out }) }}>
        Free. <span style={{ color: T.chat }}>Smart.</span> <span style={{ color: T.org }}>Yours.</span>
      </div>
      <div style={{ display: "flex", gap: 36, marginTop: 70, position: "relative" }}>
        {CARDS.map((c, i) => {
          const at = 14 + i * 8;
          return (
            <div key={c.title} style={{ width: 470, padding: "36px 38px", borderRadius: 24, background: T.bg, border: `1px solid ${T.line}`, borderTop: `6px solid ${c.c}`, boxShadow: T.shadowLg,
              opacity: interpolate(f, [at, at + 10], [0, 1], C), scale: interpolate(f, [at, at + 22], [0.8, 1], { ...C, easing: spring }) }}>
              <div style={{ width: 64, height: 64, borderRadius: 16, display: "grid", placeItems: "center", background: `${c.c}18`, color: c.c }}><Icon name={c.icon} size={34} /></div>
              <div style={{ fontSize: 44, fontWeight: 700, marginTop: 24, letterSpacing: "-.02em" }}>{c.title}</div>
              <div style={{ fontSize: 30, color: T.sub, marginTop: 10, lineHeight: 1.35 }}>{c.sub}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
