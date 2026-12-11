import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";

// The extension's icon: two speech bubbles (A and an AI sparkle) with swap arrows, own artwork in public/logo.png.
// pad: transparent margin in the 128 grid. The store wants the 128 icon at 96 with 16 padding; toolbar sizes go full-bleed.
export const AppIcon: React.FC<{ size: number; pad?: number }> = ({ size, pad = 0 }) => {
  const p = (pad / 128) * size;
  return <Img src={staticFile("logo.png")} style={{ width: size - 2 * p, height: size - 2 * p, margin: p, display: "block" }} />;
};

export const IconStill: React.FC<{ pad?: number }> = ({ pad }) => (
  <AbsoluteFill>
    <AppIcon size={useVideoConfig().width} pad={pad} />
  </AbsoluteFill>
);
