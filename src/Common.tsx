import { Bookmark, Check, X } from "lucide-react";
import { useRef, useEffect, type ReactNode } from "react";
import type { Item } from "./model";
export function Art({ n }: { n: number }) {
  if (n >= 12)
    return (
      <span
        aria-hidden
        className="art extra-art paint"
        style={{
          backgroundPosition:
            (n % 2) * 100 + "% " + Math.floor((n - 12) / 2) * 100 + "%",
        }}
      />
    );
  return (
    <span
      aria-hidden
      className="art paint"
      style={{
        backgroundPosition:
          ((n % 4) * 100) / 3 + "% " + Math.floor(n / 4) * 50 + "%",
      }}
    />
  );
}
export function Leaf({
  children,
  cls = "",
}: {
  children: ReactNode;
  cls?: string;
}) {
  return <section className={"leaf " + cls}>{children}</section>;
}
export function Face({ m }: { m: number }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className="face">
      <path
        fill={["#f2b19e", "#f3c697", "#f2db8c", "#c4daa8", "#abd4ba"][m]}
        d="M32 3C69 0 73 60 33 61C-6 64-8 2 32 3Z"
      />
      <g stroke="#3e4332" fill="none" strokeWidth="2.8" strokeLinecap="round">
        <path
          d={
            m >= 3 ? "M16 28Q20 22 24 28M40 28Q44 22 48 28" : "M20 25v4m24-4v4"
          }
        />
        <path
          d={
            [
              "M22 45Q32 33 42 45",
              "M24 42Q32 37 40 42",
              "M25 40h14",
              "M23 38Q32 49 41 38",
              "M21 37Q32 54 43 37Z",
            ][m]
          }
        />
      </g>
    </svg>
  );
}
export function Save({
  item,
  kit,
  toggle,
  compact = false,
}: {
  item: Item;
  kit: Item[];
  toggle: (i: Item) => void;
  compact?: boolean;
}) {
  const saved = kit.some((x) => x.id === item.id);
  const title = saved ? "Remove from Calm Kit" : "Add to Calm Kit";
  return (
    <button
      aria-label={title + " · " + item.name}
      title={title}
      aria-pressed={saved}
      className={compact ? "icon save" : "text"}
      onClick={() => toggle(item)}
    >
      <Bookmark fill={saved ? "currentColor" : "none"} />
      {!compact && (saved ? "Saved in Calm Kit" : title)}
    </button>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Toggle({
  label,
  on,
  action,
}: {
  label: string;
  on: boolean;
  action: () => void;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={action}
      className="between"
    >
      {label}
      <span className="switch">{on && <Check size={16} />}</span>
    </button>
  );
}
