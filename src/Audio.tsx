import { useRef, useState } from "react";
import { Pause, Play, Square, Volume2, VolumeX } from "lucide-react";
import { useStored } from "./model";

// Original loops synthesized on demand. One source feeds a single master gain.
function synth(ctx: AudioContext, name: string) {
  const rate = 24000,
    length = rate * 24;
  const buffer = ctx.createBuffer(1, length, rate),
    out = buffer.getChannelData(0);
  let low = 0,
    high = 0;
  const tau = 2 * Math.PI;
  for (let i = 0; i < length; i++) {
    const x = Math.random() * 2 - 1,
      t = i / rate;
    low += 0.042 * (x - low);
    high += 0.44 * (x - high);
    if (name === "Rain") out[i] = 0.36 * high + 0.54 * low;
    if (name === "Forest")
      out[i] = 0.32 * low * (1 + 0.4 * Math.sin((t * tau) / 8));
    if (name === "Ocean")
      out[i] =
        (0.85 * low + 0.155 * high) * (0.6 - 0.4 * Math.cos((t * tau) / 8));
    if (name === "White Noise") out[i] = 0.24 * x;
  }
  const note = (
    at: number,
    f: number,
    seconds: number,
    level: number,
    sweep = 0,
  ) => {
    for (let i = 0; i < rate * seconds; i++) {
      const t = i / rate;
      out[(Math.floor(at * rate) + i) % length] +=
        level *
        Math.min(1, t * 22) *
        Math.exp((-5 * t) / seconds) *
        (1 - t / seconds) *
        Math.sin(tau * (t * f + t * t * sweep));
    }
  };
  if (name === "Forest")
    for (const t of [1, 4, 9, 10, 17, 21]) {
      note(t, 2100, 0.46, 0.13, 1800);
      note(t + 0.24, 3200, 0.29, 0.1, -1500);
    }
  if (name === "Rain")
    for (let i = 0; i < 720; i++)
      note(Math.random() * 24, 420 + Math.random() * 2000, 0.11, 0.17, 1300);
  if (name === "Music")
    [
      293.66, 369.99, 440, 554.37, 493.88, 440, 329.63, 293.66, 246.94, 293.66,
      369.99, 440, 493.88, 369.99, 329.63, 246.94,
    ].forEach((f, i) => {
      note(i * 1.5, f, 5, 0.28);
      note(i * 1.5, f * 2, 2, 0.06);
      note(i * 1.5 + 0.03, f / 2, 6, 0.12);
    });
  return buffer;
}
export function useAudio() {
  const audio = useRef<{
    ctx: AudioContext;
    gain: GainNode;
    src?: AudioBufferSourceNode;
  } | null>(null);
  const [current, setCurrent] = useState(""),
    [playing, setPlaying] = useState(false),
    [error, setError] = useState("");
  const [volume, setVolume] = useStored("volume", 0.42),
    [muted, setMuted] = useStored("muted", false);
  function stop() {
    audio.current?.src?.stop();
    if (audio.current) audio.current.src = undefined;
    setCurrent("");
    setPlaying(false);
  }
  function fail() {
    stop();
    setError(
      "Sound is unavailable. Check your browser’s audio permissions and try again.",
    );
  }
  function play(name: string) {
    try {
      setError("");
      if (!audio.current) {
        const ctx = new AudioContext(),
          gain = ctx.createGain();
        gain.connect(ctx.destination);
        audio.current = { ctx, gain };
      }
      const a = audio.current;
      if (name === current && playing) {
        a.ctx.suspend().catch(fail);
        setPlaying(false);
        return false;
      }
      a.ctx.resume().catch(fail);
      if (name !== current) {
        stop();
        const src = a.ctx.createBufferSource();
        src.buffer = synth(a.ctx, name);
        src.loop = true;
        src.connect(a.gain);
        src.start();
        a.src = src;
      }
      a.gain.gain.value = muted ? 0 : volume;
      setCurrent(name);
      setPlaying(true);
      return true;
    } catch {
      fail();
      return false;
    }
  }
  function adjust(v: number, m: boolean) {
    setVolume(v);
    setMuted(m);
    if (audio.current)
      audio.current.gain.gain.setTargetAtTime(
        m ? 0 : v,
        audio.current.ctx.currentTime,
        0.02,
      );
  }
  return { volume, muted, adjust, current, playing, stop, play, error };
}
type Audio = ReturnType<typeof useAudio>;
export function Volume({ audio: a }: { audio: Audio }) {
  return (
    <>
      <div className="row">
        <button
          className="icon"
          aria-label={a.muted ? "Unmute" : "Mute"}
          onClick={() => a.adjust(a.volume, !a.muted)}
        >
          {a.muted ? <VolumeX /> : <Volume2 />}
        </button>
        <input
          type="range"
          aria-label="Volume"
          min={0}
          max={1}
          step={0.01}
          value={a.volume}
          onChange={(e) => a.adjust(+e.target.value, false)}
        />
        <small>{Math.round(a.volume * 100)}%</small>
      </div>
      {a.error && <p role="alert">{a.error}</p>}
    </>
  );
}
export function Playback({ audio: a, name }: { audio: Audio; name: string }) {
  const active = a.current === name,
    pause = active && a.playing;
  return (
    <div className="row">
      <button
        className="icon primary"
        aria-label={(pause ? "Pause " : "Play ") + name}
        onClick={() => a.play(name)}
      >
        {pause ? <Pause /> : <Play />}
      </button>
      <button
        className="icon outline"
        disabled={!active}
        aria-label={"Stop " + name}
        onClick={a.stop}
      >
        <Square size={16} />
      </button>
      <small role="status">
        {active ? (pause ? "Playing" : "Paused") : ""}
      </small>
    </div>
  );
}

// A separate context keeps reminders independent of paused ambient loops.
export function useChime(key = "reminder-tone") {
  const context = useRef<AudioContext | null>(null);
  const [tone, choose] = useStored(key, "Soft chime");
  const [error, report] = useState("");
  const fail = () =>
    report("Audio is unavailable. On-screen reminders will still appear.");
  function prepare() {
    try {
      const ctx = (context.current ??= new AudioContext());
      report("");
      if (ctx.state !== "running") void ctx.resume().catch(fail);
      return ctx;
    } catch {
      fail();
    }
  }
  function ring() {
    if (tone === "Silent") return;
    const ctx = prepare();
    if (!ctx) return;
    const bird = tone === "Birdsong";
    const notes = bird
      ? [1350, 1620, 1410]
      : tone === "Warm bell"
        ? [330, 495]
        : [523.25, 659.25, 784];
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        amp = ctx.createGain();
      const at = ctx.currentTime + 0.03 + i * (bird ? 0.21 : 0.28),
        length = bird ? 0.19 : 1.45;
      osc.frequency.setValueAtTime(hz, at);
      if (bird)
        osc.frequency.exponentialRampToValueAtTime(hz * 1.45, at + 0.14);
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(bird ? 0.065 : 0.145, at + 0.035);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
      osc.connect(amp).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + length);
    });
  }
  return { tone, choose, prepare, ring, error };
}
