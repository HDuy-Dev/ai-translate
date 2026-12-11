import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, T, out, sans, spring } from "../theme";
import { Browser, Headline, TransCard } from "../ui";

const P = { fontSize: 27, lineHeight: 1.75, color: "#3f3f46", margin: "0 0 26px" } as const;

// Once loaded, the card flips through target languages: same phrase, any language.
export const TARGETS = [
  ["Tiếng Việt", "nghe để tham khảo, đừng tin hoàn toàn", "Ở đây: các con số dự báo chỉ nên xem cho biết, không nên tin tuyệt đối."],
  ["日本語", "話半分に聞く", "ここでは：予測の数字を鵜呑みにしないこと。"],
  ["Español", "tomárselo con pinzas", "Aquí: no hay que creerse del todo las cifras de los pronósticos."],
  ["Français", "prendre avec des pincettes", "Ici : il ne faut pas croire aveuglément ces prévisions."],
  ["한국어", "걸러서 듣다", "여기서는: 예측 수치를 그대로 믿지 말라는 뜻이에요."],
  ["Deutsch", "mit Vorsicht genießen", "Hier: Die Prognosen nicht für bare Münze nehmen."],
];
export const FLIP_AT = 110, FLIP_EVERY = 18; // frames, relative to the scene (sound.mjs follows these)

const Bubble: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const loaded = interpolate(f, [at + 14, at + 24], [0, 1], C);
  const n = Math.max(0, Math.min(TARGETS.length - 1, Math.floor((f - FLIP_AT) / FLIP_EVERY) + 1));
  const since = f - (n ? FLIP_AT + (n - 1) * FLIP_EVERY : 0);
  const flip = n ? { opacity: interpolate(since, [0, 6], [0, 1], C), translate: interpolate(since, [0, 8], ["0px 14px", "0px 0px"], { ...C, easing: out }) } : {};
  const [lang, text, note] = TARGETS[n];
  return (
    <TransCard to={lang} src="take it with a grain of salt" srcIpa="/teɪk ɪt wɪð ə ɡreɪn əv sɔːlt/" tr={text} note={note} flip={flip} loaded={loaded} style={{
      position: "absolute", top: "calc(100% + 16px)", left: -40, zIndex: 2,
      transformOrigin: "80px 0", opacity: interpolate(f, [at, at + 8], [0, 1], C), scale: interpolate(f, [at, at + 20], [0.85, 1], { ...C, easing: spring }),
    }} />
  );
};

export const Select: React.FC = () => {
  const f = useCurrentFrame();
  const sel = [34, 70]; // drag-select window
  const pct = interpolate(f, sel, [0, 100], { ...C, easing: out });
  return (
    <AbsoluteFill style={{ fontFamily: sans }}>
      <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, display: "flex", alignItems: "center", width: 660 }}>
        <Headline at={6} kicker="Select to translate" title={<>Select it.<br />Get it.</>} sub="Meaning in context, IPA and voice — into any of 249 languages, right on the page." />
      </div>
      <Browser url="dailyreads.blog/the-quiet-economics-of-hype" width={1060} height={860} style={{
        position: "absolute", right: 80, top: 110,
        translate: interpolate(f, [0, 22], ["120px 0px", "0px 0px"], { ...C, easing: out }), opacity: interpolate(f, [0, 14], [0, 1], C),
      }}>
        <div style={{ padding: "48px 64px" }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: T.org, letterSpacing: ".1em" }}>MARKETS</div>
          <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: "-.03em", lineHeight: 1.1, margin: "10px 0 28px" }}>The quiet economics of hype</div>
          <p style={P}>Every new gadget arrives wrapped in bold forecasts. Analysts promise a billion users by next spring, and investors rush in.</p>
          <p style={P}>
            Our advice:{" "}
            <span style={{ position: "relative", whiteSpace: "nowrap", color: T.text,
              background: `linear-gradient(rgba(37,99,235,.28), rgba(37,99,235,.28)) no-repeat 0 0 / ${pct}% 100%`, borderRadius: 4 }}>
              take it with a grain of salt
              {f < 80 && f > sel[0] - 6 && (
                <svg width="22" height="40" viewBox="0 0 22 40" style={{ position: "absolute", top: -2, left: `calc(${pct}% - 11px)` }}>
                  <path d="M3 2h16M3 38h16M11 2v36" stroke={T.text} strokeWidth="3" fill="none" />
                </svg>
              )}
              {f >= 74 && <Bubble at={74} />}
            </span>
            . Most of those numbers are guesses dressed up as facts.
          </p>
          <p style={P}>History shows that the products which last are rarely the loudest at launch.</p>
        </div>
      </Browser>
    </AbsoluteFill>
  );
};
