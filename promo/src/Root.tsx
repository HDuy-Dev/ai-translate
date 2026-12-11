import { Composition, Folder, Still } from "remotion";
import { IconStill } from "./AppIcon";
import { Main, MAIN_FRAMES, Stage } from "./Main";
import { Select } from "./scenes/Select";
import { Video } from "./scenes/Video";
import { Langs } from "./scenes/Langs";
import { Rewrite } from "./scenes/Rewrite";
import { Review } from "./scenes/Review";
import { Sync } from "./scenes/Sync";
import { Free } from "./scenes/Free";
import { Outro } from "./scenes/Outro";
import { Thumb } from "./Thumb";

// Store images: each is a scene on a still-sized stage; render one frame after its animation settles (see package.json "store").
const staged = (Scene: React.FC, zoom = 1) => () => <Stage zoom={zoom}><Scene /></Stage>;
const Tile = () => <Outro cta={false} />;

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Promo" component={Main} durationInFrames={MAIN_FRAMES} fps={30} width={1920} height={1080} />
    <Folder name="Store">
      <Composition id="shot-1-select" component={staged(Select)} durationInFrames={210} fps={30} width={1280} height={800} />
      <Composition id="shot-7-video" component={staged(Video)} durationInFrames={180} fps={30} width={1280} height={800} />
      <Composition id="shot-5-langs" component={staged(Langs)} durationInFrames={120} fps={30} width={1280} height={800} />
      <Composition id="shot-2-rewrite" component={staged(Rewrite)} durationInFrames={210} fps={30} width={1280} height={800} />
      <Composition id="shot-6-review" component={staged(Review)} durationInFrames={150} fps={30} width={1280} height={800} />
      <Composition id="shot-3-sync" component={staged(Sync)} durationInFrames={210} fps={30} width={1280} height={800} />
      <Composition id="shot-4-free" component={staged(Free)} durationInFrames={210} fps={30} width={1280} height={800} />
      <Composition id="tile-small" component={staged(Tile, 1.6)} durationInFrames={90} fps={30} width={440} height={280} />
      <Composition id="yt-thumb" component={staged(Thumb)} durationInFrames={1} fps={30} width={1280} height={720} />
      <Composition id="tile-marquee" component={staged(Tile, 1.6)} durationInFrames={90} fps={30} width={1400} height={560} />
    </Folder>
    <Folder name="Icon">
      {[16, 32, 48].map((n) => <Still key={n} id={`icon${n}`} component={IconStill} width={n} height={n} />)}
      <Still id="icon128" component={IconStill} defaultProps={{ pad: 16 }} width={128} height={128} />
      <Still id="icon-preview" component={IconStill} width={512} height={512} />
    </Folder>
  </>
);
