import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AppIcon } from "./AppIcon";
import { C, T, ipa, out, sans } from "./theme";

// Lucide-style paths, same as ui.js
const PATHS: Record<string, string> = {
  volume: "M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  cloud: "M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z",
  settings: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4",
  check: "M20 6 9 17l-5-5",
  key: "M15.5 7.5 19 4m2-2-9.6 9.6M7.5 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM15.5 7.5l3 3L22 7l-3-3",
  zap: "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
  bookmark: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z",
  chevron: "m6 9 6 6 6-6",
};
export const Icon: React.FC<{ name: string; size?: number; color?: string }> = ({ name, size = 18, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={PATHS[name]} />
  </svg>
);

export const Logo: React.FC<{ size: number }> = ({ size }) => <AppIcon size={size} />;

// Bright page background: a white base under vivid, slowly drifting brand-colour glows.
export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const glow = (c: string, size: number, style: React.CSSProperties) => (
    <div style={{ position: "absolute", width: size, height: size, borderRadius: "50%", background: `radial-gradient(circle, ${c}, transparent 68%)`, ...style }} />
  );
  return (
    <AbsoluteFill style={{ background: "linear-gradient(135deg, #ffffff 0%, #f5f8ff 55%, #fff8f3 100%)", overflow: "hidden" }}>
      {glow("rgba(37,99,235,.38)", 1300, { left: -420 + f * 0.4, top: -620 })}
      {glow("rgba(139,92,246,.26)", 1000, { right: -260 - f * 0.3, top: -380 })}
      {glow("rgba(249,115,22,.30)", 1200, { right: -360 + f * 0.3, bottom: -640 })}
      {glow("rgba(236,72,153,.18)", 900, { left: -200 - f * 0.2, bottom: -560 })}
    </AbsoluteFill>
  );
};

// Kicker + headline + sub, revealed in turn from `at`.
export const Headline: React.FC<{ kicker: string; title: React.ReactNode; sub: string; at?: number; color?: string; align?: "left" | "center" }> = ({ kicker, title, sub, at = 0, color = T.chat, align = "left" }) => {
  const f = useCurrentFrame();
  const rise = (d: number) => ({
    opacity: interpolate(f, [at + d, at + d + 18], [0, 1], { ...C, easing: out }),
    translate: interpolate(f, [at + d, at + d + 18], ["0px 40px", "0px 0px"], { ...C, easing: out }),
  });
  return (
    <div style={{ fontFamily: sans, textAlign: align, maxWidth: 620 }}>
      <div style={{ ...rise(0), color, fontSize: 30, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase" }}>{kicker}</div>
      <div style={{ ...rise(5), color: T.text, fontSize: 92, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-.035em", marginTop: 18 }}>{title}</div>
      <div style={{ ...rise(10), color: T.sub, fontSize: 38, lineHeight: 1.35, marginTop: 28 }}>{sub}</div>
    </div>
  );
};

export const Browser: React.FC<{ url: string; width: number; height: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ url, width, height, children, style }) => (
  <div style={{ width, height, borderRadius: 18, background: T.bg, boxShadow: T.shadowLg, border: `1px solid ${T.line}`, overflow: "hidden", fontFamily: sans, display: "flex", flexDirection: "column", ...style }}>
    <div style={{ height: 56, flex: "none", display: "flex", alignItems: "center", gap: 10, padding: "0 20px", background: "#f1f1f4", borderBottom: `1px solid ${T.line}` }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
      <div style={{ marginLeft: 24, flex: 1, height: 34, borderRadius: 17, background: T.bg, color: T.sub, fontSize: 17, display: "flex", alignItems: "center", padding: "0 18px" }}>{url}</div>
      <div style={{ width: 34, height: 34, borderRadius: 8, display: "grid", placeItems: "center" }}><Logo size={22} /></div>
    </div>
    <div style={{ flex: 1, position: "relative" }}>{children}</div>
  </div>
);

export const Pill: React.FC<{ kind?: "chat" | "polite"; children: React.ReactNode }> = ({ kind, children }) => {
  const c = kind === "chat" ? [T.ctint, T.chat] : kind === "polite" ? [T.otint, T.org] : [T.soft, T.text];
  return <span style={{ display: "inline-block", padding: "0 10px", marginRight: 10, borderRadius: 7, border: `1px solid ${c[1]}33`, background: c[0], color: c[1], fontSize: "0.8em", fontWeight: 600, lineHeight: 1.6 }}>{children}</span>;
};

export const IconBtn: React.FC<{ name: string; color?: string; size?: number }> = ({ name, color = T.sub, size = 20 }) => (
  <span style={{ width: size * 1.8, height: size * 1.8, display: "inline-grid", placeItems: "center", color }}><Icon name={name} size={size} /></span>
);

// The selection card as the extension draws it (content.js), at about 1.85x: languages + Save on top,
// each speaker on its text's line, the AI note boxed apart, footer with the In context switch.
const K = 1.85;
export const TransCard: React.FC<{
  to: string; src: string; srcIpa?: string; tr: React.ReactNode; note?: React.ReactNode; flip?: React.CSSProperties;
  link?: string; loaded: number; style?: React.CSSProperties;
}> = ({ to, src, srcIpa, tr, note, flip, link, loaded, style }) => (
  <div style={{ width: 600, background: T.bg, border: `1px solid ${T.line}`, borderRadius: 12 * K, boxShadow: T.shadowLg, fontFamily: sans, color: T.text, textAlign: "left", whiteSpace: "normal", ...style }}>
    <div style={{ position: "relative" }}>
      <div style={{ opacity: 1 - loaded, position: "absolute", inset: "30px 26px auto" }}>
        {["40%", "85%", "60%"].map((w, i) => <div key={w} style={{ width: w, height: i === 1 ? 30 : 22, margin: "14px 0", borderRadius: 10, background: T.soft }} />)}
      </div>
      <div style={{ opacity: loaded }}>
        <div style={{ display: "flex", alignItems: "center", padding: "14px 11px 0 26px", fontSize: 13 * K, color: T.sub }}>
          English → <b style={{ color: T.chat, fontWeight: 600, marginLeft: 8, ...flip }}>{to}</b>
          <span style={{ display: "inline-flex", marginLeft: 4, color: T.sub }}><Icon name="chevron" size={22} /></span>
          <span style={{ marginLeft: "auto" }}><IconBtn name="bookmark" size={28} /></span>
        </div>
        <div style={{ padding: "12px 11px 20px 26px" }}>
          <div style={{ display: "flex", alignItems: "flex-start" }}>
            <div style={{ flex: 1, paddingTop: 10, fontSize: 13 * K, color: T.sub, lineHeight: 1.5 }}>
              {src}{srcIpa && <div style={{ fontFamily: ipa, fontSize: 13 * K }}>{srcIpa}</div>}
            </div>
            <IconBtn name="volume" color={T.text} size={28} />
          </div>
          <div style={{ display: "flex", alignItems: "flex-start", marginTop: 4 }}>
            <div style={{ flex: 1, paddingTop: 8, fontSize: 15 * K, fontWeight: 500, letterSpacing: "-.01em", lineHeight: 1.4, ...flip }}>{tr}</div>
            <IconBtn name="copy" size={28} />
            <IconBtn name="volume" color={T.text} size={28} />
          </div>
          {note && (
            <div style={{ margin: "14px 15px 0 0", padding: "11px 18px", borderLeft: `4px solid ${T.chat}`, borderRadius: "0 11px 11px 0", background: T.ctint, color: T.sub, fontSize: 12 * K, lineHeight: 1.5, ...flip }}>{note}</div>
          )}
          {link && <div style={{ display: "flex", alignItems: "center", gap: 2, marginTop: 14, color: T.chat, fontSize: 12 * K, fontWeight: 600 }}>{link}<span style={{ rotate: "-90deg", display: "inline-flex" }}><Icon name="chevron" size={24} /></span></div>}
        </div>
      </div>
    </div>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 11px 8px 26px", borderTop: `1px solid ${T.line}` }}>
      <span style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 12 * K, fontWeight: 500 }}>
        ✨ In context
        <span style={{ width: 59, height: 33, borderRadius: 17, background: T.chat, position: "relative" }}>
          <span style={{ position: "absolute", top: 4, left: 30, width: 25, height: 25, borderRadius: 13, background: "#fff" }} />
        </span>
      </span>
      <span style={{ display: "flex", alignItems: "center", color: T.sub, fontSize: 12 * K, fontWeight: 500 }}>
        <IconBtn name="volume" size={28} /><span style={{ marginLeft: -10, marginRight: 8 }}>1×</span><IconBtn name="settings" size={28} />
      </span>
    </div>
  </div>
);
