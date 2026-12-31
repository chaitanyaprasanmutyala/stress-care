import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  BookOpen,
  Heart,
  NotebookPen,
  PersonStanding,
  Wind,
  Timer as Watch,
  Headphones,
  Leaf as LeafIcon,
  Sun,
  Moon,
  ChevronDown,
  House,
  Ellipsis,
  Check,
  Shuffle,
  Feather,
  X,
  Pause,
  Play,
  Volume2,
  Settings2,
  Info,
  ChartColumn,
  Clock3,
  Flower2,
} from "lucide-react";
import "@fontsource/caveat/latin-600.css";
import "@fontsource/caveat/latin-500.css";
import "@fontsource-variable/nunito-sans";
import "./style.css";
import { Cover } from "./Cover";
import {
  useStored,
  useTimer,
  activities,
  sounds,
  resetItem,
  pages,
  slugs,
  pick,
  type Session,
  type Item,
} from "./model";
import { Clock } from "./Timer";
import { Journal, type Confirm } from "./Journal";
import { Focus, Summary } from "./Focus";
import { Kit } from "./Kit";
import { Art, Leaf, Face, Save, Dialog, Toggle } from "./Common";
import { useChime, useAudio, Playback, Volume } from "./Audio";
import { flushSync } from "react-dom";

const route = () => Math.max(0, slugs.indexOf(location.hash.slice(1)));
const themes = ["Sage", "Light", "Dark"],
  icons = [LeafIcon, Sun, Moon];
type Panel =
  "Contents" | "Accessibility" | "Privacy & data" | "Confirm" | "More" | "";
const quickTools = [
  [Wind, "Breathing", 7],
  [Watch, "One-Minute Reset", 8],
  [Headphones, "Ambient Sounds", 9],
  [NotebookPen, "Worry Note", 7],
  [Heart, "My Calm Kit", 6],
] as const;
const nav = [
  [House, "Home", 0],
  [BookOpen, "Contents", -1],
  [Flower2, "My Breaks", 1],
  [NotebookPen, "Mood Journal", 4],
  [ChartColumn, "Focus Summary", 10],
  [Heart, "Calm Kit", 6],
] as const;
const mobileNav = [
  [House, "Home", 0],
  [NotebookPen, "Journal", 4],
  [Clock3, "Focus", 5],
  [Heart, "Calm Kit", 6],
  [Ellipsis, "More", -1],
] as const;
function App() {
  const [page, setPage] = useState(route);
  const [panel, show] = useState<Panel>(""),
    [quick, setQuick] = useState(false),
    [menu, setMenu] = useState(false);
  const [theme, setTheme] = useStored("theme", "Sage"),
    [large, setLarge] = useStored("large", false),
    [reduce, setReduce] = useStored("reduce", false),
    [contrast, setContrast] = useStored("contrast", false);
  const [pref, setPref] = useStored<string[]>("activities", []),
    [kit, setKit] = useStored<Item[]>("kit", []);
  const [mood, setMood] = useState(-1),
    [activity, select] = useState(() => pick(pref, -1)),
    [feedback, respond] = useState("");
  const [worry, write] = useState(""),
    [task, setTask] = useState(""),
    [reminder, setReminder] = useState(0),
    [notice, notify] = useState("");
  const [sessions, setSessions] = useStored<Session[]>("focus", []);
  const [storageError, setError] = useState(false);
  const audio = useAudio();
  const chime = useChime();
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => notify(""), 7000);
    return () => clearTimeout(id);
  }, [notice]);
  const relax = useTimer(300, () => {
    if (audio.current === "Music") audio.stop();
    notify("Your break is complete.");
  });
  const breathe = useTimer(300, () => notify("Breathing exercise complete."));
  const reset = useTimer(60, () => notify("Reset complete."));
  const breaks = useRef(0);
  const focus = useTimer(1500, (seconds, automatic) => {
    if (automatic && reminder) chime.ring();
    setSessions((s) => [
      { seconds, time: Date.now(), task: task.trim(), breaks: breaks.current },
      ...s,
    ]);
    notify("Focus session complete.");
  });
  const lastReminder = useRef({ interval: 0, index: 0 });
  const confirmation = useRef({ message: "", action: () => {} });
  const confirm: Confirm = (message, action) => {
    confirmation.current = { message, action };
    show("Confirm");
  };
  const touch = useRef<[number, number] | null>(null);
  const previous = useRef(0);
  const ThemeIcon = icons[themes.indexOf(theme)] || LeafIcon;
  useEffect(() => {
    const failure = () => setError(true);
    const changed = () => {
      setPage(route());
      show("");
      setMenu(false);
      setQuick(false);
    };
    const hide = () => write("");
    const dismiss = (e: Event) => {
      if (!(e.target as Element).closest(".themes,.quick")) {
        setMenu(false);
        setQuick(false);
      }
    };
    window.addEventListener("storagefailure", failure);
    window.addEventListener("hashchange", changed);
    window.addEventListener("pagehide", hide);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      window.removeEventListener("hashchange", changed);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("storagefailure", failure);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, []);
  useEffect(() => {
    const n = reminder ? Math.floor(focus.elapsed / (reminder * 60)) : 0;
    if (
      focus.running &&
      !focus.done &&
      lastReminder.current.interval === reminder &&
      n > lastReminder.current.index
    ) {
      notify("A gentle reminder to take a break.");
      chime.ring();
    }
    lastReminder.current = { interval: reminder, index: n };
    if (!focus.started) breaks.current = 0;
  }, [focus.left, focus.running, reminder]);
  useEffect(() => {
    document.title = "STRESSCARE · " + pages[page];
    window.scrollTo(0, 0);
    if (!document.activeElement?.matches("#note"))
      document.querySelector("main")?.focus({ preventScroll: true });
  }, [page]);
  function go(i: number, worry = false) {
    if (i < 0 || i >= pages.length) return;
    if (page < 7 && i >= 7) previous.current = page;
    show("");
    setQuick(false);
    setMenu(false);
    if (i !== page) {
      location.hash = slugs[i];
      setPage(i);
    }
    if (worry)
      setTimeout(() => {
        const el = document.querySelector<HTMLTextAreaElement>("#note");
        el?.scrollIntoView({ block: "center" });
        el?.focus();
      }, 75);
  }
  function gotoBreak(item: Item, run = false) {
    if (run && focus.running) {
      breaks.current++;
      focus.toggle();
    }
    if (audio.current === "Music" && item.id !== "Music") audio.stop();
    select(item);
    respond("");
    relax.reset(relax.total, run);
    go(3);
  }
  function suggest(m: number) {
    setMood(m);
    const item =
      !pref.length && m === -1
        ? activities[Math.floor(Math.random() * activities.length)]
        : pick(pref, m);
    if (relax.started && !relax.done) {
      if (item.id === activity.id) {
        go(3);
        return;
      }
      confirm("Replace your current break and reset its timer?", () =>
        gotoBreak(item),
      );
      return;
    }
    gotoBreak(item);
  }
  function next() {
    if (page === 2) suggest(mood);
    else if (page < 6) go(page + 1);
    else show("Contents");
  }
  function back() {
    go(page >= 7 ? previous.current : page - 1);
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenu(false);
        setQuick(false);
      }
      if (
        document.querySelector("dialog[open]") ||
        panel ||
        menu ||
        quick ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)
      )
        return;
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") back();
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  function changeTheme(value: string, e: MouseEvent) {
    const root = document.documentElement,
      rect = e.currentTarget
        .closest(".themes")!
        .querySelector("button")!
        .getBoundingClientRect();
    root.style.setProperty(
      "--origin",
      rect.left + rect.width / 2 + "px " + (rect.top + rect.height / 2) + "px",
    );
    const apply = () =>
      flushSync(() => {
        setTheme(value);
        setMenu(false);
      });
    if (
      reduce ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      value === theme
    )
      apply();
    else if (document.startViewTransition) document.startViewTransition(apply);
    else {
      const old = document
        .querySelector(".app")!
        .cloneNode(true) as HTMLElement;
      old.inert = true;
      old.classList.add("old");
      old.style.top = -scrollY + "px";
      document.body.append(old);
      apply();
      setTimeout(() => old.remove(), 450);
    }
  }
  function toggle(item: Item) {
    setKit((k) =>
      k.some((x) => x.id === item.id)
        ? k.filter((x) => x.id !== item.id)
        : [item, ...k],
    );
  }
  function launch(item: Item) {
    if (item.category === "Ambient Sounds") {
      go(9);
      if (audio.current !== item.name || !audio.playing) audio.play(item.name);
      return;
    }
    if (item.id === "reset" || item.id === "Breathing") {
      const t = item.id === "reset" ? reset : breathe;
      go(t === reset ? 8 : 7);
      if (!t.running) {
        takeBreak();
        t.toggle();
      }
      return;
    }
    const start = () => {
      gotoBreak(item, true);
      if (item.id === "Music" && !(audio.playing && audio.current === "Music"))
        audio.play("Music");
    };
    if (relax.started && !relax.done && activity.id !== item.id)
      confirm("Start this activity in place of your current break?", start);
    else if (relax.started && !relax.done) {
      go(3);
      if (!relax.running) {
        takeBreak();
        relax.toggle();
      }
    } else start();
  }
  function takeBreak() {
    if (focus.running) {
      focus.toggle();
      breaks.current++;
    }
  }
  function save(item: Item, compact = false) {
    return <Save {...{ item, kit, toggle, compact }} />;
  }
  function navigation(mobile: boolean) {
    return (
      <nav
        aria-label={mobile ? "Mobile" : "Main"}
        className={mobile ? "bottom" : "desktop"}
      >
        {(mobile ? mobileNav : nav).map(([Icon, name, id]) => (
          <button
            key={name}
            aria-current={
              id === page || (id === 1 && page > 1 && page <= 3)
                ? "page"
                : undefined
            }
            onClick={() =>
              id === -1
                ? show(mobile ? "More" : "Contents")
                : go(id === 1 && relax.started && !relax.done ? 3 : id)
            }
          >
            <Icon />
            {name}
          </button>
        ))}
      </nav>
    );
  }
  function content() {
    switch (page) {
      case 0:
        return <Cover start={() => go(1)} />;
      case 1:
        return (
          <>
            <Leaf>
              <h1>Choose your break</h1>
              <p>Choose as many activities as you like.</p>
              <div className="activities">
                {activities.map((item) => {
                  const selected = pref.includes(item.id);
                  return (
                    <div className="card" key={item.name}>
                      <button
                        className="choose"
                        aria-pressed={selected}
                        onClick={() =>
                          setPref(
                            selected
                              ? pref.filter((x) => x !== item.id)
                              : [...pref, item.id],
                          )
                        }
                      >
                        <Art n={item.art} />
                        {item.category}
                        {selected && <Check />}
                      </button>
                      {save(item, true)}
                    </div>
                  );
                })}
                <div className="selection-count">
                  <span role="status">{pref.length} selected</span>
                  <button className="primary" onClick={next}>
                    {pref.length ? "Continue" : "Surprise me"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </Leaf>
            <Leaf cls="selection">
              <Art
                n={
                  pref.length
                    ? activities.find((a) => a.id === pref.at(-1))!.art
                    : 7
                }
              />
              <h2>Your favorites</h2>
              <p role="status">{pref.length} selected</p>
              <div className="row">
                {pref.map((p) => (
                  <button
                    className="chip"
                    key={p}
                    onClick={() => setPref(pref.filter((x) => x !== p))}
                  >
                    {p}
                    <X size={16} />
                  </button>
                ))}
              </div>
              <small>We’ll remember your choices in this browser.</small>
              <button className="primary" onClick={next}>
                {pref.length ? "Continue" : "Surprise me"} <ArrowRight />
              </button>
              {relax.started && !relax.done && (
                <button className="text" onClick={() => go(3)}>
                  Return to current break
                </button>
              )}
            </Leaf>
          </>
        );
      case 2:
        return (
          <>
            <Leaf>
              <h1>How are you feeling right now?</h1>
              {["Low", "Medium", "High"].map((name, i) => (
                <button
                  key={i}
                  aria-pressed={mood === i}
                  className="feeling"
                  onClick={() => setMood(i)}
                >
                  <Face m={i * 2} />
                  <span>
                    {name}
                    <small>
                      {
                        [
                          "Drained or a little down",
                          "Steady, somewhere in between",
                          "Upbeat or full of energy",
                        ][i]
                      }
                    </small>
                  </span>
                  {mood === i && <Check />}
                </button>
              ))}
            </Leaf>
            <Leaf>
              <Art n={3} />
              <h2>Take a moment</h2>
              <p>
                We’ll use your mood to suggest a break. This check-in stays out
                of your journal.
              </p>
              <button className="primary" disabled={mood === -1} onClick={next}>
                Show my break <ArrowRight />
              </button>
              <button className="text" onClick={() => suggest(-1)}>
                Skip check-in
              </button>
            </Leaf>
          </>
        );
      case 3:
        return (
          <>
            <Leaf>
              <Art n={activity.art} />
              <h1>{activity.name}</h1>
              <p>{activity.description}</p>
              {activity.id === "Music" && (
                <>
                  <Playback audio={audio} name="Music" />
                  <Volume audio={audio} />
                </>
              )}
              {save(activity)}
              <button
                className="outline"
                onClick={() => {
                  const change = () => {
                    const options =
                      pref.length > 1
                        ? activities.filter((x) => pref.includes(x.id))
                        : activities;
                    const index = options.findIndex(
                      (a) => a.id === activity.id,
                    );
                    gotoBreak(options[(index + 1) % options.length]);
                  };
                  if (relax.started && !relax.done)
                    confirm(
                      "Switch activities and reset your break timer?",
                      change,
                    );
                  else change();
                }}
              >
                <Shuffle /> Show me something else
              </button>
              <button className="text" onClick={() => go(1)}>
                Change preferences
              </button>
            </Leaf>
            <Leaf>
              {activity.id !== "Breathing" && <h2>Your break</h2>}
              <Clock
                timer={relax}
                breath={activity.id === "Breathing"}
                onReset={() => {
                  if (audio.current === "Music") audio.stop();
                }}
                onToggle={() => {
                  if (!relax.running) takeBreak();
                  if (
                    activity.id === "Music" &&
                    ((!relax.running &&
                      (!audio.playing || audio.current !== "Music")) ||
                      (relax.running &&
                        audio.playing &&
                        audio.current === "Music"))
                  )
                    audio.play("Music");
                }}
              />
              <div className="row">
                Did that help?
                {["Yes", "No"].map((v) => (
                  <button
                    className="chip"
                    key={v}
                    aria-pressed={feedback === v}
                    onClick={() => respond(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {feedback && (
                <small role="status">
                  {feedback === "Yes"
                    ? "Glad it helped. Save it to try again."
                    : "That’s okay. Try a different activity whenever you like."}
                </small>
              )}
            </Leaf>
          </>
        );
      case 4:
        return <Journal confirm={confirm} />;
      case 5:
        return (
          <Focus
            {...{
              timer: focus,
              task,
              setTask,
              reminder,
              setReminder,
              chime,
              go,
            }}
          />
        );
      case 6:
        return <Kit {...{ kit, toggle, start: launch }} />;
      case 7:
      case 8: {
        const minute = page === 8,
          t = minute ? reset : breathe;
        return (
          <>
            <Leaf>
              <h1>
                {minute
                  ? t.total === 60
                    ? "One-Minute Reset"
                    : "Breathing reset"
                  : t.total === 300
                    ? "Five-minute breathing"
                    : "Guided breathing"}
              </h1>
              <Clock
                timer={t}
                breath
                onToggle={() => {
                  if (!t.running) takeBreak();
                }}
              />
              {save(minute ? resetItem : activities[2])}
            </Leaf>
            {minute ? (
              <Leaf>
                <Art n={2} />
                <h2>
                  {t.total === 60 ? "One minute" : t.total / 60 + " minutes"}{" "}
                  for you
                </h2>
                <p>
                  Let your breath follow the circle. Stay comfortable and pause
                  whenever you need.
                </p>
                <button className="outline" onClick={() => go(7)}>
                  Calm Tools <ArrowRight />
                </button>
              </Leaf>
            ) : (
              <Leaf>
                <Feather size={38} />
                <h2>Worry Note</h2>
                <p>This note is temporary and is not saved.</p>
                <textarea
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="Worry Note"
                  id="note"
                  value={worry}
                  maxLength={1500}
                  placeholder="Put your thoughts here…"
                  onChange={(e) => write(e.target.value)}
                />
                <div className="between">
                  <small>{worry.length} / 1500</small>
                  <button
                    className="outline"
                    disabled={!worry}
                    onClick={() => write("")}
                  >
                    Clear
                  </button>
                </div>
              </Leaf>
            )}
          </>
        );
      }
      case 9:
        return (
          <>
            <Leaf>
              <h1>Ambient Sounds</h1>
              <p>Choose a sound to play in the background.</p>
              <div className="soundgrid">
                {sounds.map((s) => (
                  <div className="card sound" key={s.id}>
                    <Art n={s.art} />
                    <b>{s.name}</b>
                    {save(s, true)}
                    <Playback audio={audio} name={s.name} />
                  </div>
                ))}
              </div>
            </Leaf>
            <Leaf>
              <Art
                n={
                  audio.current
                    ? (sounds.find((s) => s.id === audio.current)?.art ?? 0)
                    : 3
                }
              />
              <h2>{audio.current || "Listen at your pace"}</h2>
              <small role="status">
                {audio.current
                  ? audio.playing
                    ? "Playing"
                    : "Paused"
                  : "No sound playing"}
              </small>
              <Volume audio={audio} />
              {audio.current && (
                <button className="outline" onClick={audio.stop}>
                  Stop sound
                </button>
              )}
            </Leaf>
          </>
        );
      default:
        return (
          <Summary
            {...{ sessions, confirm, go, clear: () => setSessions([]) }}
          />
        );
    }
  }
  return (
    <div
      data-theme={theme}
      className={
        "app" +
        (large ? " large" : "") +
        (reduce ? " reduced" : "") +
        (contrast ? " contrast" : "")
      }
    >
      <a
        href="#main"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <header>
        <button className="brand" onClick={() => go(0)}>
          <img src="./lotus.svg" alt="" /> <span>STRESSCARE</span>
        </button>
        {navigation(false)}
        <div className="settings">
          <div className="themes">
            <button
              className="theme"
              aria-label={"Theme: " + theme}
              aria-expanded={menu}
              onClick={() => {
                setMenu(!menu);
                setQuick(false);
              }}
            >
              <ThemeIcon />
              <span>{theme}</span>
              <ChevronDown size={16} />
            </button>
            {menu && (
              <div className="dropdown">
                {themes.map((name, i) => {
                  const Icon = icons[i];
                  return (
                    <button
                      key={name}
                      aria-pressed={name === theme}
                      onClick={(e) => changeTheme(name, e)}
                    >
                      <Icon />
                      {name}
                      {name === theme && <Check size={15} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <button
            className="icon access"
            aria-label="Accessibility"
            onClick={() => show("Accessibility")}
          >
            <PersonStanding />
          </button>
        </div>
      </header>
      {storageError && (
        <p role="alert">
          Browser storage unavailable. Changes may be lost on refresh.
        </p>
      )}
      <div className="desk">
        <main
          aria-label={pages[page]}
          tabIndex={-1}
          className={"book page" + page}
          key={page}
          onTouchStart={(e) => {
            touch.current = (e.target as Element).closest(
              "input,button,textarea,select,.scroll,.collection",
            )
              ? null
              : [e.touches[0].clientX, e.touches[0].clientY];
          }}
          onTouchEnd={(e) => {
            if (!touch.current) return;
            const t = e.changedTouches[0],
              dx = t.clientX - touch.current[0];
            if (
              Math.abs(dx) > 75 &&
              Math.abs(dx) > 2 * Math.abs(t.clientY - touch.current[1])
            )
              dx < 0 ? next() : back();
          }}
        >
          {content()}
          <div className="stitches" aria-hidden />
          <div className="ribbon" aria-hidden />
        </main>
      </div>
      <aside
        className={"quick" + (quick ? " open" : "")}
        aria-label="Quick tools"
      >
        <div className="shortcuts">
          {quickTools.map(([Icon, name, id]) => (
            <button
              key={name}
              aria-label={name}
              onClick={() => go(id, name === "Worry Note")}
            >
              <Icon />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <button
          className="fab"
          aria-label="Quick tools"
          aria-expanded={quick}
          onClick={() => {
            setQuick(!quick);
            setMenu(false);
          }}
        >
          {quick ? <X /> : <Flower2 />}
        </button>
      </aside>
      {navigation(true)}
      <footer>
        <button onClick={() => show("Privacy & data")}>
          <Info size={16} /> Privacy & data
        </button>
        <p>
          STRESSCARE is not a medical service and does not provide medical
          advice or treatment. If stress feels overwhelming or lasts a long
          time, consider speaking with a healthcare professional.
        </p>
      </footer>
      {(notice ||
        (audio.current &&
          page !== 9 &&
          !(page === 3 && activity.id === "Music"))) && (
        <div className="notice" role="status">
          {notice ? (
            <>
              {notice}
              <button
                className="icon"
                aria-label="Dismiss"
                onClick={() => notify("")}
              >
                <X />
              </button>
            </>
          ) : (
            <>
              <Volume2 size={17} />
              {audio.current}
              <button
                className="icon"
                aria-label={audio.playing ? "Pause audio" : "Resume audio"}
                onClick={() => audio.play(audio.current)}
              >
                {audio.playing ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                aria-label="Stop audio"
                onClick={audio.stop}
              >
                <X />
              </button>
            </>
          )}
        </div>
      )}
      {panel && (
        <Dialog title={panel} close={() => show("")}>
          {(panel === "Contents" || panel === "More") && (
            <div className="menuList">
              {pages.map((p, i) => (
                <button key={p} onClick={() => go(i)}>
                  <span>{i < 7 ? "0" + (i + 1) : "•"}</span>
                  {p}
                  {page === i && <Check />}
                </button>
              ))}
              <button onClick={() => show("Privacy & data")}>
                <Info />
                Privacy & data
              </button>
            </div>
          )}
          {panel === "Accessibility" && (
            <>
              <Toggle
                label="Larger text"
                on={large}
                action={() => setLarge(!large)}
              />
              <Toggle
                label="High contrast"
                on={contrast}
                action={() => setContrast(!contrast)}
              />
              <Toggle
                label="Reduce motion"
                on={reduce}
                action={() => setReduce(!reduce)}
              />
              <p>Use the left and right arrow keys or swipe to turn pages.</p>
              <button className="text" onClick={() => show("Privacy & data")}>
                <Settings2 />
                Privacy & data
              </button>
            </>
          )}
          {panel === "Privacy & data" && (
            <>
              <p>
                Your journal, focus history, Calm Kit and preferences stay in
                this browser. Anyone using this browser profile can see them.
                Worry Notes disappear on refresh or when the tab closes.
              </p>
              <p>
                No accounts or tracking. Reminders work only while this page is
                open in your browser.
              </p>
              <button
                className="outline danger"
                onClick={() =>
                  confirm(
                    "Delete all STRESSCARE data, including saved preferences and history, and end active timers?",
                    () => {
                      Object.keys(localStorage)
                        .filter((k) => k.startsWith("stresscare."))
                        .forEach((k) => localStorage.removeItem(k));
                      location.reload();
                    },
                  )
                }
              >
                Delete all local data
              </button>
            </>
          )}
          {panel === "Confirm" && (
            <>
              <p>{confirmation.current.message}</p>
              <div className="row">
                <button className="outline" onClick={() => show("")}>
                  Cancel
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    show("");
                    confirmation.current.action();
                  }}
                >
                  Confirm
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
