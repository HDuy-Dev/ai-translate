import { loadFont as loadGoogle } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadLocal } from "@remotion/fonts";
import { Easing, staticFile } from "remotion";

// Same palette as the extension's tokens.css (light theme).
export const T = {
  text: "#09090b",
  sub: "#71717a",
  line: "#e4e4e7",
  soft: "#f4f4f5",
  bg: "#ffffff",
  chat: "#2563eb",
  ctint: "#eff6ff",
  org: "#c2410c",
  otint: "#fff7ed",
  page: "#f6f7fb",
  sheet: "#188038",
  shadow: "0 1px 2px rgba(0,0,0,.05)",
  shadowLg: "0 30px 60px -12px rgba(15,23,42,.25), 0 12px 24px -8px rgba(15,23,42,.12)",
};

const { fontFamily: latin } = loadGoogle("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin", "latin-ext", "vietnamese"],
});
// Cyrillic gets Helvetica (Hiragino's is full-width); other scripts fall back to the system's fonts (macOS names first, then Noto for Linux/Windows renders).
export const sans = `${latin}, "Helvetica Neue", Arial, "Hiragino Sans", "Apple SD Gothic Neo", "PingFang SC", "PingFang TC", Thonburi, "Kohinoor Devanagari", "Geeza Pro", "Noto Sans CJK JP", "Noto Sans", sans-serif`;
loadLocal({ family: "Charis", url: staticFile("charis-latin-400.woff2") });
loadLocal({ family: "Charis", url: staticFile("charis-latin-ext-400.woff2") });
export const ipa = "Charis, serif";

export const C = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const spring = Easing.spring({ damping: 14 });
