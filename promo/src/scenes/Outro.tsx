import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";
import { Logo } from "../ui";

// Also used for the store's promo tiles, so it fills whatever size it gets.
export const Outro: React.FC<{ cta?: boolean }> = ({ cta = true }) => {
  const f = useCurrentFrame();
  const rise = (d: number) => ({
    opacity: interpolate(f, [d, d + 16], [0, 1], { ...C, easing: out }),
    translate: interpolate(f, [d, d + 16], ["0px 40px", "0px 0px"], { ...C, easing: out }),
  });
  return (
    <AbsoluteFill style={{ fontFamily: sans, alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ scale: interpolate(f, [0, 24], [0.4, 1], { ...C, easing: spring }), opacity: interpolate(f, [0, 8], [0, 1], C) }}><Logo size={176} /></div>
        <div style={{ ...rise(10), fontSize: 130, fontWeight: 800, letterSpacing: "-.045em", color: T.text, marginTop: 28 }}>AI Translate</div>
        <div style={{ ...rise(18), fontSize: 46, color: T.sub, marginTop: 6 }}>
          Understand anything. <span style={{ color: T.chat, fontWeight: 600 }}>Write like a native.</span>
        </div>
        <div style={{ ...rise(24), fontSize: 30, fontWeight: 600, color: T.org, marginTop: 14, letterSpacing: ".02em" }}>Pages · Video subtitles · Your writing · 249 languages</div>
        {cta && (
          <div style={{ ...rise(30), marginTop: 56, padding: "22px 46px", borderRadius: 999, background: T.chat, color: "#fff", fontSize: 38, fontWeight: 700, boxShadow: "0 20px 40px -10px rgba(37,99,235,.5)" }}>
            Add to Chrome — it's free
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
