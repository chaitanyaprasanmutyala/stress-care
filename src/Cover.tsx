import { ArrowRight } from "lucide-react";
import { Leaf } from "./Common";
export function Cover({ start }: { start: () => void }) {
  return (
    <>
      <Leaf cls="landscape">
        <img
          src="./lake.webp"
          className="lake paint"
          alt="A watercolor lake with wildflowers, a tiny boat and a cabin among pine trees."
        />
        <div className="caption">
          Pause. Breathe. Begin again.
          <svg
            viewBox="0 0 42 40"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden
          >
            <path d="M15 34C-10 5 6-5 18 15C35-9 53 11 15 34Z" />
          </svg>
        </div>
      </Leaf>
      <Leaf cls="cover">
        <img className="flowers paint" src="./flowers.webp" alt="" />
        <div className="hero">
          <svg
            className="sprig"
            viewBox="0 0 156 70"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M13 56Q52 45 65 51M90 50Q114 45 145 54M77 58Q74 34 89 11M77 54L55 26M78 54Q89 40 102 34" />
            <path
              fill="#98b273"
              d="M79 37Q70 15 96 4Q95 25 79 37ZM72 48Q51 46 44 19Q66 24 72 48ZM84 48Q91 26 117 28Q106 44 84 48Z"
            />
            <path d="M79 37L89 16M72 48L53 28M84 48L108 32M28 37l6 3M59 10l3 6M112 12l-4 6M127 40l8-3" />
          </svg>
          <h1>
            A small break
            <br />
            for a{" "}
            <span>
              calmer mind.
              <svg viewBox="0 0 320 20" preserveAspectRatio="none" aria-hidden>
                <path
                  fill="#f2ce74"
                  d="M0 12Q136 -9 314 9L302 11L320 14Q157 6 12 19L23 15Z"
                />
              </svg>
            </span>
          </h1>
          <p>
            Choose a little activity, take a deep breath,
            <br className="wide" /> and return to your day feeling lighter.
          </p>
          <button onClick={start} className="primary start">
            Start my break <ArrowRight />
          </button>
        </div>
      </Leaf>
    </>
  );
}
