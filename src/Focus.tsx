import { useState } from "react";
import type { useChime, useTimerSounds } from "./Audio";
import { ChartColumn, ArrowRight, Check, Volume2 } from "lucide-react";
import {
  type Timer,
  type Session,
  duration,
  week,
  sameDay,
  stamp,
} from "./model";
import { Clock } from "./Timer";
import { Art, Leaf } from "./Common";
import type { Confirm } from "./Journal";
export function Focus({
  timer: t,
  task,
  setTask,
  reminder,
  setReminder,
  chime,
  alarm,
  go,
}: {
  timer: Timer;
  task: string;
  setTask: (s: string) => void;
  reminder: number;
  setReminder: (n: number) => void;
  chime: ReturnType<typeof useChime>;
  alarm: ReturnType<typeof useTimerSounds>;
  go: (i: number) => void;
}) {
  const [custom, setCustom] = useState(![0, 20, 30, 60].includes(reminder));
  const [interval, setIntervalValue] = useState(String(reminder || 10));
  return (
    <>
      <Leaf>
        <Art n={7} />
        <h2>{t.done ? "Session complete" : "Time to focus"}</h2>
        {task && <p>{task}</p>}
        {t.done ? (
          <>
            <p>Take a moment to stretch or rest your eyes.</p>
            <button
              className="primary"
              onClick={() => {
                t.reset();
                setTask("");
              }}
            >
              Start another session
            </button>
          </>
        ) : (
          <>
            <Clock
              timer={t}
              alarm={alarm}
              onToggle={() => {
                if (reminder && !t.running) chime.prepare();
                t.toggle();
              }}
            />
            <button
              className="outline"
              disabled={!t.started}
              onClick={t.complete}
            >
              <Check /> Complete Session
            </button>
          </>
        )}
        <button className="text" onClick={() => go(10)}>
          <ChartColumn />
          Focus Summary
          <ArrowRight />
        </button>
      </Leaf>
      <Leaf>
        <h1>Focus Mode</h1>
        <label className="field">
          What would you like to focus on?
          <input
            value={task}
            maxLength={100}
            disabled={t.started && !t.done}
            placeholder="Write a task (optional)"
            onChange={(e) => setTask(e.target.value)}
          />
        </label>
        <fieldset disabled={t.started && !t.done}>
          <legend>Session length</legend>
          <div className="row">
            {[15, 25, 45].map((n) => (
              <button
                key={n}
                className="chip"
                aria-pressed={t.total === 60 * n}
                onClick={() => {
                  t.reset(60 * n);
                }}
              >
                {n} min
              </button>
            ))}
          </div>
          <small>Use Edit duration below the clock to set 1–60 minutes.</small>
        </fieldset>
        <label className="field">
          Break reminders
          <select
            aria-label="Break reminders"
            value={custom ? "custom" : reminder}
            onChange={(e) => {
              const v = e.target.value;
              setCustom(v === "custom");
              if (v !== "0") chime.prepare();
              setReminder(v === "custom" ? 0 : +v);
            }}
          >
            {[0, 20, 30, 60].map((n) => (
              <option key={n} value={n}>
                {n ? "Every " + n + " minutes" : "Off"}
              </option>
            ))}
            <option value="custom">Custom interval</option>
          </select>
        </label>
        {custom && (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              chime.prepare();
              setReminder(+interval);
            }}
          >
            <input
              aria-label="Reminder minutes"
              type="number"
              min="1"
              max="60"
              required
              value={interval}
              onChange={(e) => setIntervalValue(e.target.value)}
            />
            <button className="outline">Set reminder</button>
          </form>
        )}
        {custom && (
          <small role="status">
            {reminder === 1
              ? "Every minute"
              : reminder
                ? "Every " + reminder + " minutes"
                : "Reminders off"}
          </small>
        )}
        <div className="sound-settings">
          <label className="field">
            Reminder sound
            <select
              aria-label="Reminder sound"
              value={chime.tone}
              onChange={(e) => {
                chime.choose(e.target.value);
                chime.prepare();
              }}
            >
              <option>Soft chime</option>
              <option>Warm bell</option>
              <option>Birdsong</option>
              <option>Silent</option>
            </select>
          </label>
          <button
            className="outline icon"
            aria-label="Preview reminder sound"
            title="Preview reminder sound"
            disabled={chime.tone === "Silent"}
            onClick={chime.ring}
          >
            <Volume2 />
          </button>
        </div>
        {chime.error && <small role="alert">{chime.error}</small>}
        {reminder > 0 && reminder * 60 >= t.total && (
          <small>This session ends before a break reminder is needed.</small>
        )}
        <small>
          Reminders work only while this page is open in your browser.
        </small>
      </Leaf>
    </>
  );
}
export function Summary({
  sessions,
  clear,
  confirm,
  go,
}: {
  sessions: Session[];
  clear: () => void;
  confirm: Confirm;
  go: (i: number) => void;
}) {
  const days = week(),
    daily = days.map((d) => sessions.filter((s) => sameDay(s.time, d)));
  const total = (list: Session[]) => list.reduce((n, s) => n + s.seconds, 0);
  const max = Math.max(1, ...daily.map(total));
  return (
    <>
      <Leaf>
        <h1>Focus Summary</h1>
        {[[...daily[6]], daily.flat(), sessions].map((list, i) => (
          <div key={i} className="summary">
            <h3>{["Today", "Last 7 days", "All time"][i]}</h3>
            <div className="stats row">
              {[
                list.length,
                duration(total(list)),
                list.reduce((n, s) => n + s.breaks, 0),
              ].map((v, j) => (
                <div key={j}>
                  <strong>{v}</strong>
                  {["Sessions", "Focus time", "Breaks"][j]}
                </div>
              ))}
            </div>
          </div>
        ))}
        <button className="primary" onClick={() => go(5)}>
          Focus Mode <ArrowRight />
        </button>
      </Leaf>
      <Leaf>
        <h2>Time in focus</h2>
        <div className="chart bars">
          {days.map((d, i) => (
            <div key={i}>
              <small>{duration(total(daily[i]))}</small>
              <i
                style={{ height: Math.max(2, (total(daily[i]) / max) * 90) }}
              />
              {d.toLocaleDateString(undefined, { weekday: "short" })}
            </div>
          ))}
        </div>
        <h3>Recent sessions</h3>
        {!sessions.length ? (
          <p>Your completed sessions will appear here.</p>
        ) : (
          <>
            <div className="scroll">
              {sessions.map((s) => (
                <article key={s.time}>
                  <b>{s.task || "Focus session"}</b>
                  <small>{stamp(s.time)}</small>
                  {duration(s.seconds)} · {s.breaks}{" "}
                  {s.breaks === 1 ? "break" : "breaks"}
                </article>
              ))}
            </div>
            <button
              className="text danger"
              onClick={() =>
                confirm("Clear all focus history from this browser?", clear)
              }
            >
              Clear focus history
            </button>
          </>
        )}
      </Leaf>
    </>
  );
}
