import { android } from "./android";
import { AlarmPermissions } from "./AndroidSetup";
import { useState } from "react";
import { Dialog, Toggle } from "./Common";
import type { useTimerSounds } from "./Audio";
import {
  Bell,
  BellOff,
  Volume2,
  Play,
  Pause,
  RotateCcw,
  Pencil,
} from "lucide-react";
import { type Timer } from "./model";
function Digit({ digit }: { digit: string }) {
  const [pair, update] = useState({ previous: digit, current: digit });
  if (pair.current !== digit)
    update({ previous: pair.current, current: digit });
  return (
    <b aria-hidden="true">
      <span>{digit}</span>
      {pair.previous !== digit && (
        <span key={digit} className="old-digit" data-previous={pair.previous} />
      )}
    </b>
  );
}

type Alarm = ReturnType<typeof useTimerSounds>;

export function AlertSound({ alarm }: { alarm: Alarm }) {
  const [open, setOpen] = useState(false);
  const silent = alarm.tone === "Silent";
  return (
    <>
      <button
        className="icon alarm-button"
        aria-label={"Timer sound: " + alarm.tone}
        title={"Timer sound: " + alarm.tone}
        onClick={() => setOpen(true)}
      >
        {silent ? <BellOff size={18} /> : <Bell size={18} />}
      </button>
      {open && (
        <Dialog title="Timer sound" close={() => setOpen(false)}>
          <p>Choose the sound that plays when any timer ends.</p>
          <div className="sound-settings">
            <label className="field">
              Finish sound
              <select
                value={alarm.tone}
                onChange={(e) => {
                  alarm.choose(e.target.value);
                  if (e.target.value !== "Silent") alarm.prepare();
                }}
              >
                {["Soft chime", "Warm bell", "Birdsong", "Silent"].map(
                  (name) => (
                    <option key={name}>{name}</option>
                  ),
                )}
              </select>
            </label>
            <button
              className="icon outline"
              aria-label="Preview timer sound"
              disabled={silent}
              onClick={alarm.ring}
            >
              <Volume2 />
            </button>
          </div>
          {android ? <AlarmPermissions /> : <>
          {!silent && (
            <>
              <Toggle
                label="Background bell"
                on={alarm.background}
                action={() => alarm.setBackground(!alarm.background)}
              />
              <small>
                Plays a timed audio track with a bell at the end. Keep this tab
                open and media volume up. This may pause other audio.
              </small>
            </>
          )}
          {alarm.canNotify ? (
            <>
              <Toggle
                label="Timer notifications"
                on={alarm.enabled}
                action={alarm.toggleAlerts}
              />
              <small>
                Show a private, silent notification when the tab is in the
                background.
              </small>
            </>
          ) : (
            <small>
              Notifications are unavailable here. On iPhone, try opening the
              site from your Home Screen.
            </small>
          )}
          <small>
            Locking your phone can suspend the browser. For a guaranteed alarm,
            use your phone’s Clock app.
          </small>
          </>}
          {alarm.notificationError && (
            <small role="alert">{alarm.notificationError}</small>
          )}
          {alarm.error && <p role="alert">{alarm.error}</p>}
          <button className="primary" onClick={() => setOpen(false)}>
            Done
          </button>
        </Dialog>
      )}
    </>
  );
}

export function Clock({
  timer: t,
  alarm,
  compact = false,
  breath = false,
  onReset,
  onToggle,
}: {
  timer: Timer;
  alarm: Alarm;
  compact?: boolean;
  breath?: boolean;
  onReset?: () => void;
  onToggle?: () => void;
}) {
  const [editing, edit] = useState(false);
  const [value, setValue] = useState("");
  const mins = String(Math.floor(t.left / 60)).padStart(2, "0");
  const sec = String(t.left % 60).padStart(2, "0");
  const label = t.done
    ? "Start again"
    : t.running
      ? "Pause"
      : t.started
        ? "Resume"
        : "Start";
  const status = t.done
    ? "Complete"
    : t.running
      ? "Running"
      : t.started
        ? "Paused"
        : "Ready";
  const phase = t.elapsed % 10;
  return (
    <div className={compact ? "clock compact-clock" : "clock"}>
      {breath && (
        <div className="breath">
          <div
            className="orb"
            style={{
              transform:
                "scale(" +
                (0.68 + (0.32 * (1 - Math.cos((phase * Math.PI) / 5))) / 2) +
                ")",
            }}
          />
          <strong aria-live="polite">
            {t.done
              ? "Well done"
              : !t.running
                ? status
                : phase < 5
                  ? "Inhale slowly."
                  : "Exhale gently."}
          </strong>
        </div>
      )}
      <div
        className="digits"
        role="timer"
        aria-label={mins + " minutes " + sec + " seconds"}
      >
        {(mins + ":" + sec)
          .split("")
          .map((d, i) =>
            d === ":" ? <i key={i}>:</i> : <Digit key={i} digit={d} />,
          )}
      </div>
      <div className="duration-row">
        <small role="status">
          {status}
          {breath ? " · 5 seconds in, 5 seconds out" : ""}
        </small>
        <button
          className="text edit-time"
          onClick={() => {
            setValue(String(t.total / 60));
            edit(true);
          }}
        >
          <Pencil size={15} />
          Edit duration
        </button>
        <AlertSound alarm={alarm} />
      </div>
      {android && t.running && !android.exact() && <button className="text" onClick={()=>android?.allowAlarms()}>Allow precise alarms to prevent delays</button>}
      {alarm.error && <small role="alert">{alarm.error}</small>}
      {t.running &&
        alarm.background &&
        alarm.tone !== "Silent" &&
        alarm.warning && <small role="status">{alarm.warning}</small>}
      {editing && (
        <Dialog title="Edit duration" close={() => edit(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(value);
              if (Number.isInteger(n) && n >= 1 && n <= 60) {
                t.reset(n * 60);
                onReset?.();
                edit(false);
              }
            }}
          >
            <label className="field">
              Minutes (1–60)
              <input
                required
                aria-label="Custom minutes"
                type="number"
                inputMode="numeric"
                min="1"
                max="60"
                step="1"
                value={value}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <div className="row">
              {[1, 5, 15, 30, 60].map((n) => (
                <button
                  className="chip"
                  type="button"
                  aria-pressed={+value === n}
                  key={n}
                  onClick={() => setValue(String(n))}
                >
                  {n} min
                </button>
              ))}
            </div>
            {t.started && !t.done && (
              <small>Applying a new duration resets this timer.</small>
            )}
            <div className="row">
              <button
                type="button"
                className="outline"
                onClick={() => edit(false)}
              >
                Cancel
              </button>
              <button className="primary">Set duration</button>
            </div>
          </form>
        </Dialog>
      )}
      {!compact && (
        <div className="row">
          <button
            className={"primary slide " + (t.running ? "running" : "")}
            onClick={() => {
              if (onToggle) onToggle();
              else t.toggle();
            }}
          >
            <span>
              {t.running ? (
                <Pause size={16} fill="currentColor" />
              ) : (
                <Play size={16} fill="currentColor" />
              )}
            </span>
            {label}
          </button>
          <button
            className="outline icon"
            title="Reset"
            aria-label="Reset timer"
            onClick={() => {
              t.reset();
              onReset?.();
            }}
          >
            <RotateCcw />
          </button>
        </div>
      )}
    </div>
  );
}
