import { useRef, useState } from "react";
import { Pencil, Trash2, Check } from "lucide-react";
import { Face, Leaf } from "./Common";
import { sameDay, stamp, useStored, week, type Entry } from "./model";
export type Confirm = (message: string, action: () => void) => void;
const moods = ["Stressed", "Tense", "Okay", "Calm", "Great"];
function DeleteEntry({
  remove,
  confirm,
}: {
  remove: () => void;
  confirm: Confirm;
}) {
  const id = useRef<number>(0);
  function cancel() {
    clearTimeout(id.current);
  }
  return (
    <button
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Hold to delete entry, or press Enter to confirm"
      title="Hold to delete"
      className="icon hold"
      onPointerDown={(e) => {
        if (e.button === 0) {
          cancel();
          id.current = window.setTimeout(remove, 1200);
        }
      }}
      onPointerLeave={cancel}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onBlur={cancel}
      onClick={(e) => {
        if (e.detail === 0) confirm("Delete this mood entry?", remove);
      }}
    >
      <Trash2 />
    </button>
  );
}
export function Journal({
  confirm,
  onEdit,
}: {
  confirm: Confirm;
  onEdit: () => void;
}) {
  const [entries, update] = useStored<Entry[]>("journal", []);
  const [mood, choose] = useState(-1),
    [note, write] = useState(""),
    [edit, setEdit] = useState(0),
    [message, say] = useState("");
  const clear = () => {
    choose(-1);
    write("");
    setEdit(0);
    say("");
  };
  const recent = week().map((d) => {
    const day = entries.filter((e) => sameDay(e.time, d));
    return {
      d,
      avg: day.length
        ? Math.round(day.reduce((a, b) => a + b.mood, 0) / day.length)
        : -1,
    };
  });
  return (
    <>
      <Leaf>
        <h1>Daily Mood Journal</h1>
        <p>{edit ? "Edit your entry" : "How are you feeling today?"}</p>
        <div className="moods">
          {moods.map((label, i) => (
            <button
              key={label}
              aria-pressed={mood === i}
              onClick={() => {
                choose(i);
                say("");
              }}
            >
              <Face m={i} />
              {label}
              {mood === i && <Check size={14} />}
            </button>
          ))}
        </div>
        <label className="field">
          A note for yourself (optional)
          <textarea
            maxLength={700}
            value={note}
            placeholder="What’s on your mind?"
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <div className="row">
          <button
            className="primary"
            disabled={mood < 0}
            onClick={() => {
              const item = {
                mood,
                note: note.trim(),
                time: edit || Date.now(),
              };
              update(
                edit
                  ? entries.map((e) => (e.time === edit ? item : e))
                  : [item, ...entries],
              );
              clear();
              say(edit ? "Changes saved." : "Entry saved.");
            }}
          >
            {edit ? "Save changes" : "Save entry"}
          </button>
          {!!edit && <button onClick={clear}>Cancel</button>}
        </div>
        <small role="status">{message || "Only saved in this browser."}</small>
      </Leaf>
      <Leaf>
        <h2>Your week</h2>
        <div className="chart">
          {recent.map(({ d, avg }) => (
            <div
              key={d.getTime()}
              aria-label={d.toDateString() + ": " + (moods[avg] || "No entry")}
            >
              <span>{avg >= 0 ? <Face m={avg} /> : "–"}</span>
              {d.toLocaleDateString(undefined, { weekday: "short" })}
            </div>
          ))}
        </div>
        <small>Daily average mood · Last 7 days</small>
        <h3>Mood distribution</h3>
        <div className="moods stats">
          {moods.map((m, i) => (
            <div key={m}>
              <strong>{entries.filter((e) => e.mood === i).length}</strong>
              {m}
            </div>
          ))}
        </div>
        <h3>Recent entries</h3>
        {!entries.length ? (
          <p>Your entries will appear here.</p>
        ) : (
          <>
            <small>Hold the bin for 1.2 seconds to delete an entry.</small>
            <div className="scroll">
              {entries.map((e) => (
                <article key={e.time}>
                  <div className="between">
                    <div>
                      <b>{moods[e.mood]}</b>
                      <small>{stamp(e.time)}</small>
                    </div>
                    <button
                      className="icon"
                      aria-label="Edit entry"
                      onClick={() => {
                        setEdit(e.time);
                        choose(e.mood);
                        write(e.note);
                        say("");
                        onEdit();
                        window.scrollTo(0, 0);
                      }}
                    >
                      <Pencil />
                    </button>
                    <DeleteEntry
                      confirm={confirm}
                      remove={() => {
                        if (e.time === edit) clear();
                        update((list) => list.filter((x) => x.time !== e.time));
                      }}
                    />
                  </div>
                  {e.note && <p>{e.note}</p>}
                </article>
              ))}
            </div>
            <button
              className="text danger"
              onClick={() =>
                confirm("Delete all mood history from this browser?", () => {
                  update([]);
                  clear();
                })
              }
            >
              Delete All History
            </button>
          </>
        )}
      </Leaf>
    </>
  );
}
