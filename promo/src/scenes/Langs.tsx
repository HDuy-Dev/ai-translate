import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";

// The first 16 of LANGS in lib.js, each with its own name and a hello.
export const LANGS = [
  ["English", "Hello"], ["Tiếng Việt", "Xin chào"], ["日本語", "こんにちは"], ["한국어", "안녕하세요"],
  ["中文 (简体)", "你好"], ["中文 (繁體)", "您好"], ["ไทย", "สวัสดี"], ["Bahasa Indonesia", "Halo"],
  ["हिन्दी", "नमस्ते"], ["Français", "Bonjour"], ["Deutsch", "Hallo"], ["Español", "Hola"],
  ["Português", "Olá"], ["Italiano", "Ciao"], ["Русский", "Привет"], ["العربية", "مرحبا"],
];
export const TILE_AT = 16, TILE_EVERY = 3; // frames; sound.mjs follows these
const zh = (name: string) => (name.includes("繁") ? `"PingFang TC", ${sans}` : name.includes("简") ? `"PingFang SC", ${sans}` : sans);
const colors = [T.chat, T.org, T.sheet];

export const Langs: React.FC = () => {
  const f = useCurrentFrame();
  // A highlight hops between tiles once they are all in: any language to any language.
  const hop = [[1, 2], [11, 3], [9, 15], [4, 0]];
  const h = hop[Math.max(0, Math.min(hop.length - 1, Math.floor((f - 68) / 12)))];
  const hopOn = f >= 68;
  return (
    <AbsoluteFill style={{ fontFamily: sans, alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center", position: "relative",
        opacity: interpolate(f, [0, 16], [0, 1], { ...C, easing: out }), translate: interpolate(f, [0, 16], ["0px 40px", "0px 0px"], { ...C, easing: out }) }}>
        <div style={{ color: T.chat, fontSize: 30, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase" }}>Your languages</div>
        <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: "-.04em", color: T.text, marginTop: 10 }}>
          249 languages. <span style={{ color: T.org }}>Any direction.</span>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 380px)", gap: 20, marginTop: 56, position: "relative" }}>
        {LANGS.map(([name, hello], i) => {
          const at = TILE_AT + i * TILE_EVERY;
          const on = hopOn && h.includes(i);
          const c = colors[i % 3];
          return (
            <div key={name} style={{
              display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "18px 24px", borderRadius: 16,
              background: on ? (h[0] === i ? T.otint : T.ctint) : T.bg, border: `2px solid ${on ? (h[0] === i ? T.org : T.chat) : T.line}`, boxShadow: T.shadow,
              opacity: interpolate(f, [at, at + 8], [0, 1], C), scale: interpolate(f, [at, at + 18], [0.6, on ? 1.06 : 1], { ...C, easing: spring }),
            }}>
              <span style={{ fontSize: 30, fontWeight: 700, color: T.text, fontFamily: zh(name), whiteSpace: "nowrap" }}>{name}</span>
              <span style={{ fontSize: 24, color: on ? c : T.sub, fontFamily: zh(name), whiteSpace: "nowrap" }}>{hello}</span>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 28, fontSize: 30, fontWeight: 600, color: T.sub,
        opacity: interpolate(f, [TILE_AT + LANGS.length * TILE_EVERY, TILE_AT + LANGS.length * TILE_EVERY + 8], [0, 1], C) }}>
        …and 233 more, everything Google Translate offers
      </div>
    </AbsoluteFill>
  );
};
