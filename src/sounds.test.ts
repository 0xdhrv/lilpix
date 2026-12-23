import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

const resume = vi.fn(async () => {});

/** Stands in for any audio node or param: every method returns a node to chain. */
const node = (): unknown =>
  new Proxy(
    {},
    { get: (target, key) => Reflect.get(target, key) ?? (() => node()), set: Reflect.set },
  );

class FakeAudioContext {
  // Still "running", as it reads while a suspend is under way.
  state = "running";
  currentTime = 0;
  sampleRate = 100;
  destination = node();
  resume = resume;
  suspend = async () => {};
  createBuffer = () => ({ getChannelData: () => new Float32Array(100) });
  createGain = audioNode;
  createBiquadFilter = audioNode;
  createDynamicsCompressor = audioNode;
  createConvolver = audioNode;
  createOscillator = audioNode;
  createBufferSource = audioNode;
}

function audioNode() {
  const params = ["gain", "frequency", "Q", "detune", "threshold", "knee", "ratio"];
  const made = node() as Record<string, unknown>;
  for (const name of [...params, "attack", "release"]) made[name] = node();
  return made;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("AudioBufferSourceNode", class {});
  vi.stubGlobal("document", { addEventListener: () => {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("resumes even while the context still reads as running", async () => {
  const { playCue } = await import("./sounds.ts");
  playCue("click");
  expect(resume).toHaveBeenCalled();
});
