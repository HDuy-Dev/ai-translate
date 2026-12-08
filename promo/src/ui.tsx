import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AppIcon } from "./AppIcon";
import { C, T, out, sans } from "./theme";

// Lucide-style paths, same as ui.js
const PATHS: Record<string, string> = {
  volume: "M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  cloud: "M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z",
  settings: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4",
  check: "M20 6 9 17l-5-5",
  key: "M15.5 7.5 19 4m2-2-9.6 9.6M7.5 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM15.5 7.5l3 3L22 7l-3-3",
  zap: "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
};
export const Icon: React.FC<{ name: string; size?: number; color?: string }> = ({ name, size = 18, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={PATHS[name]} />
  </svg>
);

export const Logo: React.FC<{ size: number }> = ({ size }) => <AppIcon size={size} />;

// Soft page background with the brand's two colours, slowly drifting.
export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: T.page, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", left: -300 + f * 0.4, top: -500, background: "radial-gradient(circle, rgba(37,99,235,.16), transparent 65%)" }} />
      <div style={{ position: "absolute", width: 1000, height: 1000, borderRadius: "50%", right: -300 + f * 0.3, bottom: -500, background: "radial-gradient(circle, rgba(234,88,12,.14), transparent 65%)" }} />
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
