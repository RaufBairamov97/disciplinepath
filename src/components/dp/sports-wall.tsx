import * as React from "react";
import { Pause, Play } from "lucide-react";
import bike from "@/assets/opening/bike.jpg";
import carry from "@/assets/opening/carry.jpg";
import lunge from "@/assets/opening/lunge.jpg";
import press from "@/assets/opening/press.jpg";
import pull from "@/assets/opening/pull.jpg";
import squat from "@/assets/opening/squat.jpg";
import { cn } from "@/lib/utils";

/** Court and field markings, drawn in a 300 x 400 box. */
const FIELDS = {
  tennis: (
    <>
      <rect x="55" y="40" width="190" height="320" />
      <path d="M79 40v320M221 40v320M79 127h142M79 273h142M150 127v146M40 200h220" />
    </>
  ),
  football: (
    <>
      <rect x="45" y="30" width="210" height="340" />
      <path d="M45 72h210M45 104h210M45 136h210M45 168h210M45 200h210M45 232h210M45 264h210M45 296h210M45 328h210" />
      <path
        d="M118 80v240M182 80v240"
        strokeWidth="8"
        strokeDasharray="2 14"
        strokeLinecap="butt"
      />
    </>
  ),
  basketball: (
    <>
      <rect x="50" y="12" width="200" height="376" />
      <path d="M50 200h200M118 12v76h64V12M118 388v-76h64v76M62 12v56a95 95 0 0 0 176 0V12M62 388v-56a95 95 0 0 1 176 0v56" />
      <circle cx="150" cy="200" r="24" />
      <path d="M126 88a24 24 0 0 0 48 0M126 312a24 24 0 0 1 48 0" />
    </>
  ),
  swimming: (
    <>
      <rect x="50" y="30" width="200" height="340" />
      <path d="M90 30v340M130 30v340M170 30v340M210 30v340" strokeDasharray="12 7" />
      <path d="M70 62v276M110 62v276M150 62v276M190 62v276M230 62v276M62 62h16M102 62h16M142 62h16M182 62h16M222 62h16M62 338h16M102 338h16M142 338h16M182 338h16M222 338h16" />
    </>
  ),
  soccer: (
    <>
      <rect x="45" y="30" width="210" height="340" />
      <path d="M45 200h210M92 30v52h116V30M92 370v-52h116v52M122 30v20h56V30M122 370v-20h56v20M126 82a28 28 0 0 0 48 0M126 318a28 28 0 0 1 48 0" />
      <circle cx="150" cy="200" r="36" />
    </>
  ),
  running: (
    <>
      <rect x="45" y="30" width="210" height="340" rx="105" />
      <rect x="63" y="48" width="174" height="304" rx="87" />
      <rect x="81" y="66" width="138" height="268" rx="69" />
      <rect x="99" y="84" width="102" height="232" rx="51" />
      <path d="M201 200h54" />
    </>
  ),
};

type Tile = { name: string } & ({ photo: string } | { field: keyof typeof FIELDS });

/** To give a sport its own photo, swap `field` for `photo`. */
const ROWS: Tile[][] = [
  [
    { name: "Tennis", field: "tennis" },
    { name: "Fitness", photo: squat },
    { name: "Basketball", field: "basketball" },
    { name: "Cycling", photo: bike },
    { name: "Swimming", field: "swimming" },
    { name: "Strength", photo: press },
  ],
  [
    { name: "Mobility", photo: lunge },
    { name: "Football", field: "football" },
    { name: "Muscle", photo: pull },
    { name: "Soccer", field: "soccer" },
    { name: "Power", photo: carry },
    { name: "Running", field: "running" },
  ],
];

function SportTile({ tile }: { tile: Tile }) {
  return (
    <div className="relative mr-2 aspect-[3/4] h-full shrink-0 overflow-hidden rounded-2xl bg-neutral-900 lg:mr-3 lg:rounded-3xl">
      {"photo" in tile ? (
        <img src={tile.photo} alt="" className="h-full w-full object-cover" />
      ) : (
        <svg
          viewBox="0 0 300 400"
          className="h-full w-full -translate-y-[5%] scale-[0.82] text-gold"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        >
          {FIELDS[tile.field]}
        </svg>
      )}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black via-black/80 to-transparent lg:h-24" />
      <p className="dp-wide absolute bottom-3.5 left-4 text-lg text-white lg:bottom-5 lg:left-5 lg:text-2xl">
        {tile.name}
      </p>
    </div>
  );
}

/** Rows of sports that glide past in opposite directions. People can pause them. */
export function SportsWall({ className }: { className?: string }) {
  const [paused, setPaused] = React.useState(false);

  return (
    <div className={cn("relative overflow-hidden bg-black", className)}>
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
            {[...row, ...row].map((tile, i) => (
              <SportTile key={i} tile={tile} />
            ))}
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black via-black/80 to-transparent lg:h-44" />
      <p className="dp-wide absolute left-5 top-6 text-[2rem] uppercase text-gold lg:left-8 lg:top-8 lg:text-6xl">
        Discipline
      </p>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Play moving pictures" : "Pause moving pictures"}
        className="absolute right-4 top-5 flex size-11 items-center justify-center rounded-full bg-black/70 text-white focus-visible:outline-2 focus-visible:outline-gold motion-reduce:hidden"
      >
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
      </button>
    </div>
  );
}
