type Cue = [ms: number, opacity: number, transform: string, easing?: string, clipPath?: string];

type DesignLayer = {
  file: string;
  role: "back" | "front";
  motion: string;
  /** Fit trimmed sprites proportionally inside stage percentages. Padded layers fill the stage. */
  bounds?: [left: number, top: number, width: number, height: number];
  angle?: number;
  origin?: [number, number] | string;
  cues?: Cue[];
};

type TextBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotate?: number;
  color: string;
  font: string;
  weight: number;
  style?: string;
  tracking?: number;
  case?: string;
  motionLayer?: string;
};

export type TurnDesign = {
  id: string;
  title: string;
  description?: string;
  layers: DesignLayer[];
  portrait: [left: number, top: number, width: number, height: number];
  portraitCues?: Cue[];
  name: TextBox;
  label: TextBox;
};

// The first two illustrations use named choreography from the supplied motion
// helper. Their live type has its own entrance, independent of the title plate.
type Choreography = [delay: number, start: string, overshoot: string, exit: string];
const LEGACY: Record<string, Record<string, Choreography>> = {
  "fortunes-wheel": {
    base: [0, "translateY(16%) scale(.84)", "scale(1.014)", "translateY(17%) scale(.86)"],
    spin: [70, "rotate(-85deg) scale(.87)", "rotate(5deg)", "rotate(38deg) scale(.86)"],
    fan: [40, "rotate(-13deg) scale(.79)", "rotate(2deg)", "rotate(10deg) scale(.83)"],
    ink: [135, "scale(.70)", "scale(1.03)", "scale(.87)"],
    portrait: [155, "translateY(9%) scale(.96)", "translateY(-.6%)", "translateY(12%) scale(.97)"],
    plate: [245, "translateY(8%) scaleX(.88)", "scaleX(1.025)", "translateY(12%)"],
    accent: [155, "scale(.78)", "scale(1.025)", "scale(.89)"],
    name: [315, "translateY(3.8%)", "translateY(-.28%)", "translateY(5%)"],
    label: [365, "translateY(2.4%)", "translateY(-.18%)", "translateY(4%)"],
  },
  "front-page": {
    base: [0, "translate(24%,-27%) rotate(15deg) scale(.79)", "translate(-.8%,.5%) rotate(-1.4deg)", "translate(-7%,34%) rotate(-10deg)"],
    fan: [40, "translate(17%,-20%) rotate(-16deg) scale(.82)", "rotate(2.4deg)", "translate(-4%,30%) rotate(11deg)"],
    ink: [120, "translateY(-8%) scaleY(.9)", "scaleY(1.015)", "translateY(24%) rotate(-8deg)"],
    accent: [330, "translate(2%,-4%) rotate(-8deg) scale(1.32)", "rotate(.6deg) scale(.97)", "translateY(22%) rotate(-8deg)"],
    portrait: [165, "translate(8%,-6%) rotate(4deg)", "translate(-.6%,.4%)", "translate(-2%,24%) rotate(-7deg)"],
    plate: [205, "translateY(-12%) scale(1.17)", "translateY(.8%) scale(.982)", "translateY(26%) rotate(-6deg)"],
    name: [235, "translateY(-8%) scale(1.19)", "translateY(.7%) scale(.981)", "translateY(26%) rotate(-6deg)"],
    label: [330, "translate(2%,-4%) rotate(-8deg) scale(1.32)", "rotate(.6deg) scale(.97)", "translateY(22%) rotate(-8deg)"],
  },
};

function legacyCues([delay, start, overshoot, exit]: Choreography): Cue[] {
  return [
    [0, 0, start],
    [10 + delay, 0, start, "cubic-bezier(.12,.8,.25,1)"],
    [300 + delay, 1, overshoot, "ease-out"],
    [445 + delay, 1, "none"],
    [2350 - delay * 0.34, 1, "none", "cubic-bezier(.48,.02,.84,.4)"],
    [2670 - delay * 0.25, 0, exit],
  ];
}

function cueFrames(cues: Cue[], duration: number): Keyframe[] {
  // Directional reveals uncover a full-size layer without scaling a single axis.
  const frames = cues.map(([ms, opacity, transform, easing, clipPath]) => ({
    offset: ms / duration, opacity, transform: transform || "none", easing: easing || "linear",
    ...(clipPath ? { clipPath } : {}),
  }));
  // Without an explicit end, Web Animations interpolates back to the still pose.
  const last = frames[frames.length - 1];
  if (last.offset < 1) frames.push({ ...last, offset: 1 });
  return frames;
}

const FADE: Keyframe[] = [
  { opacity: 0, offset: 0 }, { opacity: 1, offset: 0.16 },
  { opacity: 1, offset: 0.82 }, { opacity: 0, offset: 1 },
];

function addText(wrapper: HTMLElement, spec: TextBox, text: string) {
  const box = document.createElement("div");
  box.className = "astillon-yt-type";
  Object.assign(box.style, {
    left: `${spec.x}%`, top: `${spec.y}%`, width: `${spec.width}%`, height: `${spec.height}%`,
    transform: `translate(-50%, -50%) rotate(${spec.rotate ?? 0}deg)`,
  });
  const span = document.createElement("span");
  const tracking = spec.tracking ?? 0;
  span.textContent = text;
  Object.assign(span.style, {
    fontFamily: spec.font, fontWeight: String(spec.weight), fontStyle: spec.style ?? "normal",
    color: spec.color, letterSpacing: `${tracking}em`,
  });
  box.append(span);
  wrapper.append(box);

  // Measure at the chooser's 100 px reference size, before rotation or stage scaling.
  return (context: CanvasRenderingContext2D, size: number) => {
    context.font = `${spec.style ?? "normal"} ${spec.weight} 100px ${spec.font}`;
    const metrics = context.measureText(text);
    const width = metrics.width / 100 + Array.from(text).length * Math.max(-0.08, tracking);
    const height = (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) / 100 || 0.78;
    const px = Math.min(size * spec.width / 100 / Math.max(0.1, width),
      size * spec.height / 100 * 0.81 / Math.max(0.66, height));
    span.style.fontSize = `${Math.max(0.3, px)}px`;
  };
}

/** Compose a still preview first. The presentation owner starts and cancels timed playback. */
export function composeTurnStage(
  stage: HTMLElement, design: TurnDesign, images: HTMLImageElement[],
  portrait: HTMLElement, name: string, caption: string,
) {
  stage.classList.add("astillon-yt-illustrated");
  stage.dataset.theme = design.id;
  const tracks: { node: HTMLElement; cues: Cue[] }[] = [];
  const choreography = LEGACY[design.id];

  function add(role: DesignLayer["role"] | "portrait" | "name" | "label", layer?: DesignLayer) {
    const node = role === "portrait" ? portrait : document.createElement("div");
    node.classList.add("astillon-yt-layer");
    node.dataset.role = role;
    if (layer) node.dataset.file = layer.file;
    const origin = layer?.origin ?? "85% 90%";
    node.style.transformOrigin = Array.isArray(origin) ? `${origin[0]}% ${origin[1]}%` : origin;
    const cues = choreography
      ? legacyCues(choreography[layer?.motion ?? role] ?? choreography.base)
      : role === "portrait" ? design.portraitCues : layer?.cues;
    if (!Array.isArray(cues) || !cues.length || cues.some((cue, i) =>
      !Array.isArray(cue) || !Number.isFinite(cue[0]) || !Number.isFinite(cue[1])
      || cue[0] < (i ? cues[i - 1][0] : 0))) {
      throw new Error(`Invalid ${design.id} motion for ${layer?.file ?? role}`);
    }
    tracks.push({ node, cues });
    stage.append(node);
    return node;
  }

  function addImages(role: DesignLayer["role"]) {
    design.layers.forEach((layer, index) => {
      if (layer.role !== role) return;
      const image = images[index];
      image.alt = "";
      image.draggable = false;
      image.className = "astillon-yt-slice";
      if (layer.bounds) {
        const [left, top, width, height] = layer.bounds;
        Object.assign(image.style, {
          position: "absolute", left: `${left}%`, top: `${top}%`,
          width: `${width}%`, height: `${height}%`, objectFit: "contain",
          transform: `rotate(${layer.angle ?? 0}deg)`,
        });
      }
      add(role, layer).append(image);
    });
  }

  addImages("back");
  const [left, top, width, height] = design.portrait;
  const character = add("portrait").querySelector<HTMLElement>(".astillon-yt-character")!;
  character.style.left = `${left + width / 2}%`;
  character.style.top = `${top + height}%`;
  addImages("front");

  // The first foreground piece may be scenery, such as the Bardic curtains.
  // Match each caption's full-stage wrapper to its exact backing and pivot.
  const title = design.id === "fortunes-wheel" || design.name.case === "preserve" ? name : name.toLocaleUpperCase();
  const fitters = (["name", "label"] as const).map(role => {
    const spec = design[role];
    const backing = choreography ? undefined : design.layers.find(layer => layer.file === spec.motionLayer);
    return addText(add(role, backing), spec, role === "name" ? title : caption);
  });
  const context = document.createElement("canvas").getContext("2d");
  return {
    fit() {
      const size = stage.clientWidth;
      if (context && size) for (const fit of fitters) fit(context, size);
    },
    play(duration: number, reduced: boolean, animations: Animation[]) {
      const plan = tracks.map(({ node, cues }) => ({ node, frames: reduced ? FADE : cueFrames(cues, duration) }));
      const start = animations.length;
      try {
        for (const { node, frames } of plan) {
          animations.push(node.animate(frames, { duration, fill: "both" }));
        }
      } catch (error) {
        for (const animation of animations.splice(start)) animation.cancel();
        throw error;
      }
    },
  };
}
