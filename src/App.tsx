import { useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import {
  Environment,
  Float,
  Lightformer,
  OrbitControls,
  PerformanceMonitor,
} from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Backdrop } from "./Backdrop.tsx";
import {
  BACKGROUND_NAMES,
  backgroundFor,
  bgValue,
  type BackgroundName,
  type Theme,
} from "./backgrounds.ts";
import { SHELL_NAMES, shellValue, type ShellName } from "./shells.ts";
import { COSTUME_NAMES, COSTUMES, costumeValue, type CostumeName } from "./costumes.ts";
import { Bot } from "./Bot.tsx";
import { CameraFit } from "./CameraFit.tsx";
import { Intro } from "./Intro.tsx";
import { SceneFog } from "./SceneFog.tsx";
import { CommandMenu } from "./CommandMenu.tsx";
import { EXPRESSION_NAMES, type ExpressionName } from "./expressions.ts";
import { festivalCostume } from "./festival.ts";
import { usePersistent, useMediaQuery } from "./hooks.ts";
import {
  CommandIcon,
  InfoIcon,
  LedOffIcon,
  LedOnIcon,
  MoonIcon,
  SoundOffIcon,
  SoundOnIcon,
  SunIcon,
} from "./icons.tsx";
import { playCue, playExpression, type Cue } from "./sounds.ts";
import { enableTilt, tiltNeedsPermission } from "./tilt.ts";

const hasWebGL = (() => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    // Release the probe's context right away; browsers cap how many stay live.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
})();

const MAX_DPR = Math.min(devicePixelRatio, 1.75);

// Goes straight to the renderer, so the React tree doesn't re-render.
function AdaptiveResolution() {
  const setDpr = useThree((s) => s.setDpr);
  return (
    <PerformanceMonitor
      factor={1}
      onChange={({ factor }) => setDpr(Math.round((1 + (MAX_DPR - 1) * factor) * 4) / 4)}
    />
  );
}

const oneOf =
  <T extends string>(names: readonly T[]) =>
  (value: unknown): value is T =>
    (names as readonly unknown[]).includes(value);

const fromValue = <T extends string>(
  names: readonly T[],
  toValue: (name: T) => string,
  value: string,
) => names.find((name) => toValue(name) === value) ?? null;

const isExpression = oneOf(EXPRESSION_NAMES);
const isBackground = oneOf(BACKGROUND_NAMES);
const isShell = oneOf(SHELL_NAMES);
const isCostumeName = oneOf(COSTUME_NAMES);

const isCostume = (value: unknown): value is CostumeName | null =>
  value === null || isCostumeName(value);

// undefined when the value isn't a costume item; null is "No costume".
const costumeFromValue = (value: string) =>
  value === costumeValue(null)
    ? null
    : (fromValue(COSTUME_NAMES, costumeValue, value) ?? undefined);

const isTheme = (value: unknown): value is Theme | null =>
  value === null || value === "light" || value === "dark";

export default function App() {
  const [expression, setExpression] = useState<ExpressionName>("neutral");
  const [background, setBackground] = usePersistent<BackgroundName>(
    "lilpix:background",
    () => "studio",
    isBackground,
  );
  const [shell, setShell] = usePersistent<ShellName>("lilpix:shell", () => "graphite", isShell);
  const [costume, setCostume] = usePersistent<CostumeName | null>(
    "lilpix:costume",
    () => null,
    isCostume,
  );
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const [savedTheme, setTheme] = usePersistent<Theme | null>("lilpix:theme", () => null, isTheme);
  const theme: Theme = savedTheme ?? (systemDark ? "dark" : "light");
  const [sound, setSound] = usePersistent("lilpix:sound", () => true);
  const [leds, setLeds] = usePersistent("lilpix:leds", () => false);
  const [follow, setFollow] = usePersistent("lilpix:follow", () => true);
  const [fog, setFog] = usePersistent("lilpix:fog", () => false);
  const [menuOpen, setMenuOpen] = useState(false);
  // The count restarts the label's animation.
  const [costumeLabel, setCostumeLabel] = useState<{
    text: string;
    count: number;
  } | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  // Touch devices get the drawer and a visible trigger at any width; ⌘K needs a keyboard.
  const mobile = useMediaQuery("(max-width: 640px), (pointer: coarse)");
  const coarse = useMediaQuery("(pointer: coarse)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const previewExpression = highlighted && isExpression(highlighted) ? highlighted : null;
  const previewShell = highlighted ? fromValue(SHELL_NAMES, shellValue, highlighted) : null;
  const previewCostume = highlighted ? costumeFromValue(highlighted) : undefined;
  const previewBackground = highlighted ? fromValue(BACKGROUND_NAMES, bgValue, highlighted) : null;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const name = festivalCostume();
    if (name) setCostume(name);
  }, [setCostume]);

  // iOS only allows asking for sensor access from a user gesture. It has to be
  // touchend: a touch pointerdown doesn't count as a gesture, and the request fails.
  useEffect(() => {
    if (!mobile) return;
    if (!tiltNeedsPermission()) {
      void enableTilt();
      return;
    }
    const onTap = () =>
      void enableTilt().then((settled) => {
        if (settled) window.removeEventListener("touchend", onTap);
      });
    window.addEventListener("touchend", onTap);
    return () => window.removeEventListener("touchend", onTap);
  }, [mobile]);

  const choose = (name: ExpressionName) => {
    setExpression(name);
    if (sound) playExpression(name);
  };

  const cue = (name: Cue, pitch?: number) => {
    if (sound) playCue(name, pitch);
  };

  const cycle = () =>
    choose(EXPRESSION_NAMES[(EXPRESSION_NAMES.indexOf(expression) + 1) % EXPRESSION_NAMES.length]);

  const stepCostume = (by: number) => {
    const list = [null, ...COSTUME_NAMES];
    const next = list[(list.indexOf(costume) + by + list.length) % list.length];
    setCostume(next);
    cue(next ? "swish" : "pop");
    setCostumeLabel((last) => ({
      text: next ? COSTUMES[next].label : "No costume",
      count: (last?.count ?? 0) + 1,
    }));
  };

  useEffect(() => {
    if (!costumeLabel) return;
    const id = setTimeout(() => setCostumeLabel(null), 1400);
    return () => clearTimeout(id);
  }, [costumeLabel]);

  const toggleTheme = () => {
    cue("click", theme === "dark" ? 5 : -5);
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const toggleLeds = () => {
    cue(leds ? "off" : "on");
    setLeds(!leds);
  };
  const toggleFollow = () => {
    cue(follow ? "off" : "on", -5);
    setFollow(!follow);
  };
  const toggleFog = () => {
    cue(fog ? "off" : "on", -12);
    setFog(!fog);
  };

  const toggleSound = () => {
    if (!sound) playCue("on");
    setSound(!sound);
  };

  const setOpen = (open: boolean) => {
    setMenuOpen(open);
    setHighlighted(null);
  };

  // The menu's items still take pointer moves while it slides away; a highlight
  // set then would never clear, leaving the bot stuck on a preview.
  const highlight = (value: string) => {
    if (menuOpen) setHighlighted(value);
  };

  // Re-subscribes every render so the handler always sees current state.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(!menuOpen);
        return;
      }
      if (menuOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        stepCostume(e.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      const name = EXPRESSION_NAMES[Number(e.key) - 1];
      if (name) choose(name);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const dark = theme === "dark";

  if (!hasWebGL) {
    return (
      <p className="fallback">
        lilpix needs WebGL to draw its 3D robot, and this browser has it turned off or does not
        support it.
      </p>
    );
  }

  return (
    <>
      {/* The scene is all canvas, so give crawlers and screen readers a heading. */}
      <h1 className="sr-only">lilpix, a tiny 3D robot with a pixel face</h1>
      <p className="sr-only">
        Click the bot to cycle its expressions, press ← or → to change its costume, or press ⌘K for
        the command menu.
      </p>
      <Canvas
        shadows="percentage"
        dpr={[1, MAX_DPR]}
        // The effect composer does its own multisampling, so skip it on the canvas.
        gl={{ antialias: false, powerPreference: "high-performance" }}
        camera={{ fov: 35 }}
      >
        <AdaptiveResolution />
        <CameraFit />
        <Backdrop name={previewBackground ?? background} theme={theme} />
        {fog && (
          <SceneFog
            color={backgroundFor(previewBackground ?? background)[theme].base}
            theme={theme}
          />
        )}
        <ambientLight intensity={dark ? 0.15 : 0.25} />
        <directionalLight
          position={[10, 18, 14]}
          intensity={dark ? 1 : 1.4}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
          shadow-radius={12}
          shadow-bias={-0.0005}
        />
        <Environment resolution={256}>
          <Lightformer intensity={2} position={[0, 5, -9]} scale={[10, 10, 1]} />
          <Lightformer
            intensity={1.5}
            position={[-5, 1, -1]}
            rotation-y={Math.PI / 2}
            scale={[50, 2, 1]}
          />
          <Lightformer
            intensity={1.5}
            position={[10, 1, 0]}
            rotation-y={-Math.PI / 2}
            scale={[50, 2, 1]}
          />
        </Environment>

        <Intro skip={reducedMotion}>
          <Float
            speed={2}
            rotationIntensity={reducedMotion ? 0 : 0.25}
            floatIntensity={reducedMotion ? 0 : 0.8}
          >
            <Bot
              expression={previewExpression ?? expression}
              shell={previewShell ?? shell}
              costume={previewCostume === undefined ? costume : previewCostume}
              costumeSaved={previewCostume === undefined || previewCostume === costume}
              theme={theme}
              leds={leds}
              follow={follow}
              reducedMotion={reducedMotion}
              onClick={cycle}
            />
          </Float>
        </Intro>

        {/* Only the LEDs are pushed past the threshold, so only they glow.
            Glow reads weaker on light backgrounds, so push it harder there. */}
        <EffectComposer multisampling={4}>
          <Bloom
            mipmapBlur
            luminanceThreshold={1}
            luminanceSmoothing={0}
            intensity={dark ? 1.4 : 2}
            radius={0.7}
          />
        </EffectComposer>

        <OrbitControls enablePan={false} minDistance={20} maxDistance={160} />
      </Canvas>

      <p className="costume-label" aria-live="polite">
        {costumeLabel && <span key={costumeLabel.count}>{costumeLabel.text}</span>}
      </p>

      <div className="toolbar">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {dark ? <SunIcon /> : <MoonIcon />}
        </button>
        <button type="button" onClick={toggleSound} aria-label="Sound" aria-pressed={sound}>
          {sound ? <SoundOnIcon /> : <SoundOffIcon />}
        </button>
        <button type="button" onClick={toggleLeds} aria-label="LEDs" aria-pressed={leds}>
          {leds ? <LedOnIcon /> : <LedOffIcon />}
        </button>
        <a href="/about/" aria-label="About lilpix">
          <InfoIcon />
        </a>
      </div>

      {mobile && (
        <button
          type="button"
          className="menu-trigger"
          onClick={() => setOpen(true)}
          aria-label="Open command menu"
        >
          <CommandIcon />
        </button>
      )}

      <CommandMenu
        open={menuOpen}
        onOpenChange={setOpen}
        touch={coarse}
        highlighted={highlighted ?? expression}
        onHighlight={highlight}
        expression={expression}
        background={background}
        shell={shell}
        costume={costume}
        theme={theme}
        sound={sound}
        leds={leds}
        follow={follow}
        fog={fog}
        onExpression={(name) => {
          choose(name);
          setOpen(false);
        }}
        onBackground={(name) => {
          cue("swish", -7);
          setBackground(name);
          setOpen(false);
        }}
        onShell={(name) => {
          cue("pop", SHELL_NAMES.indexOf(name) * 2);
          setShell(name);
          setOpen(false);
        }}
        onCostume={(name) => {
          cue(name ? "swish" : "pop");
          setCostume(name);
          setOpen(false);
        }}
        // Toggles keep the menu open so the change is visible right away.
        onToggleTheme={toggleTheme}
        onToggleSound={toggleSound}
        onToggleLeds={toggleLeds}
        onToggleFollow={toggleFollow}
        onToggleFog={toggleFog}
      />
    </>
  );
}
