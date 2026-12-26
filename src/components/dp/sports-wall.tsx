import * as React from "react";
import { Pause, Play } from "lucide-react";
import basketball from "@/assets/opening/basketball.jpg";
import bike from "@/assets/opening/bike.jpg";
import football from "@/assets/opening/football.jpg";
import lunge from "@/assets/opening/lunge.jpg";
import press from "@/assets/opening/press.jpg";
import pull from "@/assets/opening/pull.jpg";
import running from "@/assets/opening/running.jpg";
import soccer from "@/assets/opening/soccer.jpg";
import squat from "@/assets/opening/squat.jpg";
import swimming from "@/assets/opening/swimming.jpg";
import tennis from "@/assets/opening/tennis.jpg";
import { cn } from "@/lib/utils";

type Sport = { name: string; photo: string };

const ROWS: Sport[][] = [
  [
    { name: "Tennis", photo: tennis },
    { name: "Fitness", photo: squat },
    { name: "Basketball", photo: basketball },
    { name: "Swimming", photo: swimming },
    { name: "Strength", photo: press },
  ],
  [
    { name: "Football", photo: football },
    { name: "Soccer", photo: soccer },
    { name: "Mobility", photo: lunge },
    { name: "Running", photo: running },
    { name: "Cycling", photo: bike },
    { name: "Muscle", photo: pull },
  ],
];

function SportTile({ sport }: { sport: Sport }) {
  return (
    <div className="relative mr-2 aspect-[3/4] h-full shrink-0 overflow-hidden rounded-2xl bg-neutral-900 lg:mr-3 lg:rounded-3xl">
      <img src={sport.photo} alt="" loading="lazy" className="h-full w-full object-cover" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black via-black/80 to-transparent lg:h-24" />
      <p className="dp-wide absolute bottom-3.5 left-4 text-lg text-white lg:bottom-5 lg:left-5 lg:text-2xl">
        {sport.name}
      </p>
    </div>
  );
}

/** Rows of sports that glide past in opposite directions. People can pause them. */
export function SportsWall({ className }: { className?: string }) {
  const [paused, setPaused] = React.useState(false);

  return (
    <div className={cn("relative overflow-hidden bg-black pt-20 lg:pt-32", className)}>
      <div className="flex h-full flex-col gap-2 lg:gap-3" aria-hidden>
        {ROWS.map((row, r) => (
          <div
            key={r}
            className="dp-glide flex min-h-0 w-max flex-1"
            style={{
              animationDirection: r % 2 ? "reverse" : "normal",
              animationPlayState: paused ? "paused" : "running",
            }}
          >
            {[...row, ...row].map((sport, i) => (
              <SportTile key={i} sport={sport} />
            ))}
          </div>
        ))}
      </div>

      <p className="dp-wide absolute left-5 top-6 text-[2rem] uppercase text-gold lg:left-8 lg:top-9 lg:text-6xl">
        Discipline
      </p>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Play moving pictures" : "Pause moving pictures"}
        className="absolute right-4 top-[1.125rem] lg:right-6 lg:top-11 flex size-11 items-center justify-center rounded-full text-white focus-visible:outline-2 focus-visible:outline-gold motion-reduce:hidden"
      >
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
      </button>
    </div>
  );
}
