import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, out, sans, spring } from "../theme";
import { Browser, Headline, TransCard } from "../ui";

// Frames relative to the scene (sound.mjs follows these).
export const PAUSE_AT = 88, CARD_AT = 94;
const LINE2_AT = 46;

// Card above the hovered word, as the extension draws it.
const Card: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <TransCard to="Español" src="shot" srcIpa="/ʃɑːt/" tr="algo poco probable" note="Aquí: «a long shot» = algo con pocas posibilidades de salir bien."
      link="Translate the whole sentence" loaded={interpolate(f, [CARD_AT + 14, CARD_AT + 24], [0, 1], C)} style={{
        position: "absolute", bottom: "calc(100% + 18px)", left: -260, zIndex: 3, fontWeight: 400,
        transformOrigin: "290px 100%", opacity: interpolate(f, [CARD_AT, CARD_AT + 8], [0, 1], C), scale: interpolate(f, [CARD_AT, CARD_AT + 20], [0.85, 1], { ...C, easing: spring }),
      }} />
  );
};

const Cursor: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <svg width="34" height="40" viewBox="0 0 17 20" style={{ position: "absolute", zIndex: 4, filter: "drop-shadow(0 2px 3px rgba(0,0,0,.4))", ...style }}>
    <path d="M1 1v15l4-4 3 7 3-1-3-7h6z" fill="#fff" stroke="#000" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

export const Video: React.FC = () => {
  const f = useCurrentFrame();
  const t = Math.min(f, PAUSE_AT); // the picture and the progress bar stop when the hover pauses the video
  const line2 = f >= LINE2_AT;
  const hover = f >= PAUSE_AT - 4 && line2;
  const paused = interpolate(f, [PAUSE_AT, PAUSE_AT + 6, PAUSE_AT + 30, PAUSE_AT + 40], [0, 1, 1, 0], C);
  return (
    <AbsoluteFill style={{ fontFamily: sans }}>
      <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, display: "flex", alignItems: "center", width: 660 }}>
        <Headline at={6} kicker="Video subtitles" title={<>Hover.<br />Pause.<br />Understand.</>} sub="Rest the pointer on any subtitle word. The video pauses and AI explains what it means right there." />
      </div>
      <Browser url="watch.example.com/startup-stories-ep-4" width={1060} height={860} style={{
        position: "absolute", right: 80, top: 110,
        translate: interpolate(f, [0, 22], ["120px 0px", "0px 0px"], { ...C, easing: out }), opacity: interpolate(f, [0, 14], [0, 1], C),
      }}>
        <div style={{ position: "absolute", inset: 0, background: "#0b0b0f" }}>
          {/* the "footage": a slow drifting evening scene */}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(160deg, #38bdf8 0%, #818cf8 40%, #f472b6 72%, #fdba74 100%)", opacity: 1 }} />
          {[[180, 160, 220, "#fde68a"], [720, 120, 160, "#93c5fd"], [520, 420, 300, "#f9a8d4"], [880, 520, 200, "#fdba74"]].map(([x, y, r, c], i) => (
            <div key={i} style={{ position: "absolute", left: (x as number) + Math.sin(t / 30 + i) * 30, top: (y as number) + Math.cos(t / 40 + i) * 20, width: r, height: r, borderRadius: "50%",
              background: `radial-gradient(circle, ${c}aa, transparent 70%)` }} />
          ))}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 220, background: "linear-gradient(transparent, rgba(0,0,0,.5))" }} />
          {/* pause badge */}
          <div style={{ position: "absolute", left: "50%", top: 300, translate: "-50% -50%", width: 110, height: 110, borderRadius: 55, background: "rgba(0,0,0,.55)", display: "grid", placeItems: "center", opacity: paused, scale: String(0.8 + paused * 0.2) }}>
            <svg width="44" height="44" viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="#fff" /></svg>
          </div>
          {/* subtitle */}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 120, textAlign: "center" }}>
            <span style={{ display: "inline-block", padding: "8px 18px", background: "rgba(8,8,8,.75)", color: "#fff", fontSize: 40, fontWeight: 500, borderRadius: 6, position: "relative" }}>
              {line2 ? (
                <>Honestly, it's a long{" "}
                  <span style={{ position: "relative", borderRadius: 4, padding: "0 4px", background: hover ? "rgba(37,99,235,.75)" : "transparent" }}>
                    shot
                    {f >= CARD_AT && <Card />}
                  </span>.
                </>
              ) : "We spent six months on this pitch."}
            </span>
          </div>
          {/* controls */}
          <div style={{ position: "absolute", left: 28, right: 28, bottom: 26, color: "#fff", fontSize: 20, fontWeight: 600 }}>
            <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.3)" }}>
              <div style={{ height: 6, borderRadius: 3, width: `${32 + t * 0.06}%`, background: "#ef4444" }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 14 }}>
              <svg width="26" height="26" viewBox="0 0 24 24">{f >= PAUSE_AT ? <path d="M7 4l13 8-13 8z" fill="#fff" /> : <path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="#fff" />}</svg>
              <span>3:{String(12 + Math.floor(t / 30)).padStart(2, "0")} / 9:48</span>
              <span style={{ marginLeft: "auto", padding: "2px 8px", border: "2px solid #fff", borderRadius: 5, fontSize: 16 }}>CC</span>
            </div>
          </div>
          <Cursor style={{
            left: interpolate(f, [56, 84], [920, 690], { ...C, easing: out }),
            top: interpolate(f, [56, 84], [560, 646], { ...C, easing: out }),
            opacity: interpolate(f, [50, 56], [0, 1], C),
          }} />
        </div>
      </Browser>
    </AbsoluteFill>
  );
};
