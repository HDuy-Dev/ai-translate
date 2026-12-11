import { AbsoluteFill, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { Backdrop } from "./ui";
import { Hook } from "./scenes/Hook";
import { Select } from "./scenes/Select";
import { Video } from "./scenes/Video";
import { Langs } from "./scenes/Langs";
import { Rewrite } from "./scenes/Rewrite";
import { Review } from "./scenes/Review";
import { Sync } from "./scenes/Sync";
import { Free } from "./scenes/Free";
import { Outro } from "./scenes/Outro";

const T = linearTiming({ durationInFrames: 15 });
export const MAIN_FRAMES = 105 + 210 + 180 + 120 + 210 + 150 + 165 + 120 + 120 - 8 * 15;

export const Main: React.FC = () => (
  <AbsoluteFill>
    <Backdrop />
    {/* made by sound.mjs (npm run render); its cue times follow the scene timings below */}
    <Audio src={staticFile("soundtrack.m4a")} />
    <TransitionSeries>
      <TransitionSeries.Sequence name="Hook" durationInFrames={105}><Hook /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={T} />
      <TransitionSeries.Sequence name="Select" durationInFrames={210}><Select /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={T} />
      <TransitionSeries.Sequence name="Video" durationInFrames={180}><Video /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={T} />
      <TransitionSeries.Sequence name="Langs" durationInFrames={120}><Langs /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={T} />
      <TransitionSeries.Sequence name="Rewrite" durationInFrames={210}><Rewrite /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={T} />
      <TransitionSeries.Sequence name="Review" durationInFrames={150}><Review /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={T} />
      <TransitionSeries.Sequence name="Sync" durationInFrames={165}><Sync /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={T} />
      <TransitionSeries.Sequence name="Free" durationInFrames={120}><Free /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={T} />
      <TransitionSeries.Sequence name="Outro" durationInFrames={120}><Outro /></TransitionSeries.Sequence>
    </TransitionSeries>
  </AbsoluteFill>
);

// A 1920x1080 scene scaled to fit any still size (store screenshots, promo tiles).
export const Stage: React.FC<{ children: React.ReactNode; zoom?: number }> = ({ children, zoom = 1 }) => {
  const { width, height } = useVideoConfig();
  const s = Math.min(width / 1920, height / 1080) * zoom;
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", width: 1920, height: 1080, left: (width - 1920) / 2, top: (height - 1080) / 2, scale: String(s) }}>{children}</div>
    </AbsoluteFill>
  );
};
