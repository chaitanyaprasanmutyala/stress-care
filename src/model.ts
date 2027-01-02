import { useState, useEffect, useRef } from "react";
import { android, pending } from "./android";
export const pages = [
  "Home",
  "Choose Your Break",
  "Mood Check-in",
  "Your Break",
  "Daily Mood Journal",
  "Focus Mode",
  "My Calm Kit",
  "Calm Tools",
  "One-Minute Reset",
  "Ambient Sounds",
  "Focus Summary",
];
export const slugs = [
  "home",
  "breaks",
  "check-in",
  "your-break",
  "journal",
  "focus",
  "kit",
  "tools",
  "reset",
  "sounds",
  "summary",
];
export type Item = {
  id: string;
  name: string;
  description: string;
  category: string;
  art: number;
};
export const activities: Item[] = [
  [
    "Music",
    "Listen to calming music",
    "Let your shoulders drop and follow the soft notes. Press play when you’re ready.",
  ],
  [
    "Reading",
    "Enjoy a few pages",
    "Pick up a book you enjoy. Read a few pages slowly, letting each sentence settle.",
  ],
  [
    "Breathing",
    "Breathe slowly",
    "Follow the circle as it grows and shrinks. Breathe at a pace that feels comfortable.",
  ],
  [
    "Quiet Time",
    "Enjoy a quiet moment",
    "Set your screen aside. Soften your gaze and notice the sounds around you.",
  ],
  [
    "Walking",
    "Take a short walk",
    "Find a safe path. Walk at an easy pace and notice three colors along the way.",
  ],
  [
    "Stretching",
    "Stretch gently",
    "Relax your jaw. Slowly roll your shoulders, then reach up if it feels comfortable.",
  ],
  [
    "Meditation",
    "Try a short meditation",
    "Sit comfortably. Notice your breath. When your mind wanders, gently bring it back.",
  ],
  [
    "Nature",
    "Notice the natural world",
    "Look out a window or step outside. Follow a moving leaf, a cloud or the changing light.",
  ],
  [
    "Hydration",
    "Take a water break",
    "Pour yourself a glass of water. Take a few slow sips and notice the temperature.",
  ],
  [
    "Drawing",
    "Doodle for a while",
    "Pick up a pencil. Draw one thing nearby, or fill a page with loose lines and shapes.",
  ],
  [
    "Eye Rest",
    "Rest your eyes",
    "Look away from your screen. Let your gaze settle on something far away, then blink slowly.",
  ],
  [
    "Gratitude",
    "Recall a kind moment",
    "Think of something that made today a little easier. Pause to remember how it felt.",
  ],
].map(([category, name, description], art) => ({
  id: category,
  category,
  name,
  description,
  art: art < 8 ? art : art + 4,
}));
export const resetItem: Item = {
  id: "reset",
  category: "Breathing",
  name: "One-Minute Reset",
  description:
    "Breathe in and out gently, five seconds each way. Start with one minute or choose your own duration.",
  art: 2,
};
export const sounds: Item[] = ["Rain", "Forest", "Ocean", "White Noise"].map(
  (name, i) => ({
    name,
    category: "Ambient Sounds",
    art: i + 8,
    description: [
      "Listen to a steady shower and soft drops.",
      "Rest among birdsong and rustling leaves.",
      "Follow the ebb and flow of the waves.",
      "Settle into an even wash of sound.",
    ][i],
    id: name,
  }),
);
export type Entry = { time: number; mood: number; note: string };
export type Session = {
  time: number;
  task: string;
  seconds: number;
  breaks: number;
};
export function read<T>(key: string, defaultValue: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("stresscare." + key) || "null") ??
      defaultValue
    );
  } catch {
    return defaultValue;
  }
}
export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => read(key, fallback));
  useEffect(() => {
    try {
      localStorage.setItem("stresscare." + key, JSON.stringify(value));
    } catch {
      window.dispatchEvent(new Event("storagefailure"));
    }
  }, [key, value]);
  return [value, setValue] as const;
}
export function pick(pref: string[], mood: number, except?: string) {
  const order = [
    [3, 2, 10, 0, 8, 6, 11, 7, 1, 9, 5, 4],
    [1, 5, 9, 0, 11, 3, 8, 6, 4, 2, 7, 10],
    [4, 5, 7, 9, 2, 6, 8, 0, 1, 3, 11, 10],
  ][mood] ?? [2, 0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const choices = order
    .map((i) => activities[i])
    .filter((a) => a.id !== except);
  return choices.find((a) => pref.includes(a.id)) ?? choices[0];
}
export const stamp = (time: number) =>
  new Date(time).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function duration(seconds: number) {
  const m = Math.floor(seconds / 60),
    s = seconds % 60;
  return [
    m >= 60 ? Math.floor(m / 60) + "h" : "",
    m % 60 ? (m % 60) + "m" : "",
    s || !m ? s + "s" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export function week() {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - 6 + i);
    return d;
  });
}
export const sameDay = (time: number, d: Date) =>
  new Date(time).toDateString() === d.toDateString();
type Alarm = ReturnType<typeof import("./Audio").useTimerSounds>;
export function useTimer(
  seconds: number,
  finish?: (elapsed: number, automatic: boolean) => void,
  alarm?: Alarm,
  id = 0,
) {
  const [state, set] = useState(() => {
    const saved = pending(id);
    const total = (saved?.total ?? seconds) * 1000;
    return {total, remaining:total, end:saved?.end || 0};
  });
  const { total, remaining, end } = state;
  const [now, tick] = useState(Date.now);
  const left = end ? Math.max(0, end - now) : remaining;
  const track = useRef<ReturnType<Alarm["arm"]>>(undefined);
  const armed = useRef("");
  const settings = alarm?.tone + ":" + alarm?.background;
  const native = useRef(false);
  function schedule(deadline: number, duration = total / 1000) {
    track.current?.cancel();
    armed.current = settings;
    native.current = false;
    if (android) {
      if (!deadline) android.cancel(id);
      else native.current = android.arm(id, deadline, duration, alarm?.tone ?? "Soft chime");
    }
    track.current = deadline && !native.current ? alarm?.arm(deadline) : undefined;
  }
  useEffect(() => () => track.current?.cancel(), []);
  useEffect(() => {
    if (end > Date.now() && settings !== armed.current) schedule(end);
  }, [settings, end]);
  function expire() {
    const played = native.current || (track.current?.finish() ?? false);
    track.current = undefined;
    alarm?.finish(played);
    finish?.(total / 1000, true);
  }
  const callback = useRef(expire);
  callback.current = expire;
  useEffect(() => {
    if (!end) return;
    let finished = false;
    const sync = () => {
      if (finished) return;
      const t = Date.now();
      tick(t);
      if (t >= end) {
        finished = true;
        clearInterval(id);
        set({ total, remaining: 0, end: 0 });
        callback.current();
      }
    };
    const id = setInterval(sync, 200);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [end, total]);
  function reset(newSeconds = total / 1000, start = false) {
    const t = Date.now();
    schedule(start ? t + newSeconds * 1000 : 0, newSeconds);
    tick(t);
    set({
      remaining: newSeconds * 1000,
      total: newSeconds * 1000,
      end: start ? t + newSeconds * 1000 : 0,
    });
  }
  function toggle() {
    const t = Date.now();
    tick(t);
    if (end) {
      if (t >= end) expire();
      else schedule(0);
      set({ total, remaining: Math.max(0, end - t), end: 0 });
    } else {
      schedule(t + (remaining || total));
      set({
        total,
        remaining: remaining || total,
        end: t + (remaining || total),
      });
    }
  }
  function complete() {
    if (left > 0) {
      schedule(0);
      finish?.(
        Math.round(
          (total - (end ? Math.max(0, end - Date.now()) : remaining)) / 1000,
        ),
        false,
      );
      set({ total, remaining: 0, end: 0 });
    }
  }
  return {
    deadline: end,
    total: total / 1000,
    left: Math.ceil(left / 1000),
    elapsed: (total - left) / 1000,
    done: left === 0,
    running: !!end,
    started: left < total || !!end,
    reset,
    toggle,
    complete,
  };
}
export type Timer = ReturnType<typeof useTimer>;
