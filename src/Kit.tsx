import { android } from "./android";
import { useState } from "react";
import { Download, Printer, Play } from "lucide-react";
import type { Item } from "./model";
import { Leaf, Art, Save } from "./Common";
export function Kit({
  kit,
  toggle,
  start,
  onAdd,
}: {
  kit: Item[];
  toggle: (item: Item) => void;
  start: (item: Item) => void;
  onAdd: () => void;
}) {
  const [name, setName] = useState(""),
    [description, describe] = useState(""),
    [error, setError] = useState("");
  return (
    <>
      <Leaf>
        <h1>My Calm Kit</h1>
        <p>Keep your favorite ways to unwind in one place.</p>
        <div className="collection">
          {!kit.length ? (
            <>
              <Art n={7} />
              <p>
                Use the bookmark on an activity or add your own break to begin.
              </p>
            </>
          ) : (
            kit.map((item) => (
              <article key={item.id}>
                <div className="between">
                  <Art n={item.art} />
                  <div>
                    <small>{item.category}</small>
                    <b>{item.name}</b>
                  </div>
                  <Save item={item} kit={kit} toggle={toggle} compact />
                </div>
                <p>{item.description}</p>
                <button className="outline" onClick={() => start(item)}>
                  <Play size={17} />
                  Start activity
                </button>
              </article>
            ))
          )}
        </div>
      </Leaf>
      <Leaf>
        <h2>Add your own break</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            toggle({
              name: name.trim(),
              description: description.trim(),
              category: "Custom",
              id: "custom" + Date.now(),
              art: 7,
            });
            setName("");
            describe("");
            onAdd();
          }}
        >
          <label className="field">
            Activity name
            <input
              maxLength={60}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Water the plants"
            />
          </label>
          <label className="field">
            Short description
            <textarea
              required
              maxLength={300}
              value={description}
              onChange={(e) => describe(e.target.value)}
              placeholder="How would you like to spend your break?"
            />
          </label>
          <button
            className="primary"
            disabled={!name.trim() || !description.trim()}
          >
            Add to Calm Kit
          </button>
        </form>
        <div className="row">
          <button
            className="outline"
            disabled={!kit.length}
            onClick={() => android ? android.printKit() : window.print()}
          >
            <Printer />
            Print
          </button>
          <button
            className="outline"
            disabled={!kit.length}
            onClick={async () => {
              try {
                const { download } = await import("./pdf");
                await download(kit);
              } catch {
                setError("Download unavailable. Use Print to save a PDF.");
              }
            }}
          >
            <Download />
            Download PDF
          </button>
        </div>
        {error && <small role="alert">{error}</small>}
      </Leaf>
      <div className="print">
        <img src="./lotus.svg" width="60" /> STRESSCARE
        <h1>My Personal Calm Kit</h1>
        <p>Choose one activity. Take a few minutes and go at your own pace.</p>
        {kit.map((i) => (
          <article key={i.id}>
            <b>{i.name}</b>
            <p>{i.description}</p>
          </article>
        ))}
      </div>
    </>
  );
}
