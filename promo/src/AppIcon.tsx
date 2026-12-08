import { useId } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { sans } from "./theme";

// The extension's icon ("Aurora"), own artwork. 文 ⇄ A says "translate" in any language;
// the sweep runs warm (the language you read/write) to cool (the one you get).
// pad: transparent margin in the 128 grid. The store wants the 128 icon at 96 with 16 padding; toolbar sizes go full-bleed.
// shortcut: 文 and A are text, so their shape comes from this Mac's fonts; turn them into paths if renders move to another OS.
const CJK = `"Hiragino Sans", "PingFang SC", "Noto Sans CJK JP", sans-serif`;
const STOPS: [number, string][] = [[0, "#fb923c"], [0.38, "#ec4899"], [0.68, "#8b5cf6"], [1, "#3b82f6"]];

export const AppIcon: React.FC<{ size: number; pad?: number }> = ({ size, pad = 0 }) => {
  const id = useId().replace(/:/g, "");
  const s = (128 - 2 * pad) / 128;
  const arrow = { fill: "none", stroke: "#fff", strokeWidth: 6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg width={size} height={size} viewBox="0 0 128 128">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">{STOPS.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>
        <radialGradient id={`${id}s`} cx=".25" cy=".15" r=".8"><stop offset="0" stopColor="#fff" stopOpacity=".45" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <filter id={`${id}d`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#4c1d95" floodOpacity=".35" /></filter>
      </defs>
      <g transform={`translate(${pad} ${pad}) scale(${s})`}>
        <rect width="128" height="128" rx="30" fill={`url(#${id}g)`} />
        <rect width="128" height="128" rx="30" fill={`url(#${id}s)`} />
        <g filter={`url(#${id}d)`}>
          <text x={40} y={42} fontSize={44} fill="#fff" textAnchor="middle" dominantBaseline="central" fontWeight={700} fontFamily={CJK}>文</text>
          <text x={88} y={88} fontSize={50} fill="#fff" textAnchor="middle" dominantBaseline="central" fontWeight={800} fontFamily={sans}>A</text>
          <path d="M68 24c24-2 38 10 36 32M96 48l8 10 9-10" {...arrow} strokeOpacity=".9" />
          <path d="M60 104c-24 2-38-10-36-32M32 80l-8-10-9 10" {...arrow} strokeOpacity=".55" />
        </g>
      </g>
    </svg>
  );
};

export const IconStill: React.FC<{ pad?: number }> = ({ pad }) => (
  <AbsoluteFill>
    <AppIcon size={useVideoConfig().width} pad={pad} />
  </AbsoluteFill>
);
