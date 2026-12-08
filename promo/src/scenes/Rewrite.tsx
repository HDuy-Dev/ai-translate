import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";
import { Headline, Icon, IconBtn, Logo, Pill } from "../ui";

const INPUT = "mai rảnh ko, đi cafe với mình nha";

const Result: React.FC<{ kind: "chat" | "polite"; label: string; level: string; text: string; meaning: string; at: number }> = ({ kind, label, level, text, meaning, at }) => {
  const f = useCurrentFrame();
  const c = kind === "chat" ? T.chat : T.org;
  return (
    <div style={{
      marginTop: 20, padding: "22px 26px", border: `1px solid ${T.line}`, borderLeft: `5px solid ${c}`, borderRadius: 18, background: T.bg, boxShadow: T.shadow,
      opacity: interpolate(f, [at, at + 10], [0, 1], C), translate: interpolate(f, [at, at + 18], ["0px 30px", "0px 0px"], { ...C, easing: out }),
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: c, fontSize: 20, fontWeight: 600 }}>
        <span><Pill kind={kind}>{level}</Pill>{label}</span>
        <span><IconBtn name="volume" color={T.text} size={22} /><IconBtn name="copy" size={22} /></span>
      </div>
      <div style={{ fontSize: 31, fontWeight: 600, letterSpacing: "-.01em", marginTop: 6 }}>{text}</div>
      <div style={{ fontSize: 22, color: T.sub, marginTop: 12, paddingTop: 12, borderTop: `1px solid ${T.line}` }}>{meaning}</div>
    </div>
  );
};

export const Rewrite: React.FC = () => {
  const f = useCurrentFrame();
  const typed = INPUT.slice(0, Math.round(interpolate(f, [24, 66], [0, INPUT.length], C)));
  const press = interpolate(f, [74, 78, 84], [1, 0.92, 1], C);
  return (
    <AbsoluteFill style={{ fontFamily: sans }}>
      <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, display: "flex", alignItems: "center", width: 660 }}>
        <Headline at={6} color={T.org} kicker="Rewrite" title={<>Write freely.<br />Sound natural.</>} sub="Type in Vietnamese, English or a mix. Get a casual and a polite version." />
      </div>
      <div style={{
        position: "absolute", right: 110, top: 90, width: 960, padding: 30, borderRadius: 22, background: T.bg, border: `1px solid ${T.line}`, boxShadow: T.shadowLg, color: T.text,
        translate: interpolate(f, [0, 22], ["0px 80px", "0px 0px"], { ...C, easing: out }), opacity: interpolate(f, [0, 14], [0, 1], C),
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 700, color: T.chat }}><Logo size={36} />Rewrite</span>
          <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 800, color: "#fff" }}>
            <span style={{ background: T.org, borderRadius: "11px 11px 11px 3px", padding: "5px 10px" }}>VI</span>
            <span style={{ color: T.sub }}>→</span>
            <span style={{ background: T.chat, borderRadius: "11px 11px 3px 11px", padding: "5px 10px" }}>EN</span>
            <IconBtn name="cloud" color={T.chat} size={24} /><IconBtn name="settings" size={24} />
          </span>
        </div>
        <div style={{ marginTop: 18, minHeight: 100, padding: "16px 20px", border: `1px solid ${f > 20 && f < 76 ? T.chat : T.line}`, borderRadius: 12, fontSize: 28, lineHeight: 1.5 }}>
          {typed || <span style={{ color: "#a1a1aa" }}>Type a sentence…</span>}
          {f > 20 && f < 76 && Math.floor(f / 8) % 2 === 0 && <span style={{ borderLeft: `3px solid ${T.text}`, marginLeft: 2 }} />}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
          <span style={{ color: T.sub, fontSize: 18 }}>{typed.length}/500</span>
          <span style={{ background: T.chat, color: "#fff", borderRadius: 10, padding: "12px 28px", fontSize: 22, fontWeight: 600, scale: String(press) }}>Rewrite</span>
        </div>
        {f >= 80 && f < 96 && ["85%", "60%"].map((w) => (
          <div key={w} style={{ marginTop: 20, padding: 26, border: `1px solid ${T.line}`, borderRadius: 18 }}>
            <div style={{ width: w, height: 24, borderRadius: 8, background: T.soft, opacity: interpolate(Math.sin(f / 3), [-1, 1], [0.5, 1]) }} />
          </div>
        ))}
        {f >= 96 && <>
          <Result at={96} kind="chat" level="A1" label="Chat · Slack/Teams" text="Free tomorrow? Let's grab a coffee!" meaning="Mai rảnh không? Đi cà phê nha!" />
          <Result at={106} kind="polite" level="A2/B1" label="Polite · Email/Formal" text="Would you be free to get a coffee with me tomorrow?" meaning="Ngày mai bạn có rảnh đi cà phê với mình không?" />
        </>}
      </div>
      {f >= 120 && (
        <div style={{ position: "absolute", right: 70, bottom: 70, display: "flex", alignItems: "center", gap: 10, padding: "12px 22px", borderRadius: 999, background: T.text, color: "#fff", fontSize: 22, fontWeight: 600,
          opacity: interpolate(f, [120, 130], [0, 1], C), scale: interpolate(f, [120, 136], [0.7, 1], { ...C, easing: spring }) }}>
          <Icon name="volume" size={22} /> Listen at your own speed
        </div>
      )}
    </AbsoluteFill>
  );
};
