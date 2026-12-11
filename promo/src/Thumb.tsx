import { AbsoluteFill } from "remotion";
import { T, sans } from "./theme";
import { Logo, TransCard } from "./ui";

// YouTube thumbnail (1280x720, drawn on the 1920x1080 stage): few big words that read at phone size, the real card as proof.
export const Thumb: React.FC = () => (
  <AbsoluteFill style={{ fontFamily: sans }}>
    <div style={{ position: "absolute", left: 90, top: 0, bottom: 0, width: 960, display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <Logo size={96} />
        <span style={{ fontSize: 54, fontWeight: 800, letterSpacing: "-.03em", color: T.text }}>AI Translate</span>
      </div>
      <div style={{ marginTop: 40, fontSize: 160, fontWeight: 800, lineHeight: 0.98, letterSpacing: "-.05em", color: T.text }}>
        Get the<br /><span style={{ color: T.chat }}>real meaning</span>
      </div>
      <div style={{ display: "flex", gap: 18, marginTop: 50 }}>
        <span style={{ whiteSpace: "nowrap", padding: "14px 30px", borderRadius: 999, background: T.org, color: "#fff", fontSize: 44, fontWeight: 800 }}>FREE</span>
        <span style={{ whiteSpace: "nowrap", padding: "14px 30px", borderRadius: 999, background: T.bg, border: `3px solid ${T.text}`, color: T.text, fontSize: 44, fontWeight: 700 }}>Pages · Videos</span>
      </div>
    </div>
    <div style={{ position: "absolute", left: 1090, top: 230, rotate: "3deg" }}>
      <div style={{ display: "inline-block", marginLeft: 70, padding: "10px 24px", borderRadius: 10, background: "rgba(8,8,8,.85)", color: "#fff", fontSize: 44, fontWeight: 600 }}>
        it's a long <span style={{ background: T.chat, borderRadius: 6, padding: "0 8px" }}>shot</span>
      </div>
      <TransCard to="Español" src="shot" srcIpa="/ʃɑːt/" tr="algo poco probable" note="Aquí: «a long shot» = algo con pocas posibilidades de salir bien."
        loaded={1} style={{ marginTop: 26, scale: "1.2", transformOrigin: "0 0" }} />
    </div>
  </AbsoluteFill>
);
