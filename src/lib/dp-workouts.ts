import type { Onboarding } from "./dp-types";

export type Exercise = {
  name: string;
  sets: number;
  reps: string;
  rest: number;
  tempo?: string;
  note?: string;
};

export type Session = {
  day: string;
  title: string;
  focus: string;
  minutes: number;
  block: string;
  exercises: Exercise[];
};

/* ------------------------------------------------------------------ */
/* Medical adaptation                                                  */
/* ------------------------------------------------------------------ */

function swapForJoints(ex: Exercise, joints: string[]): Exercise {
  const has = (j: string) => joints.some((x) => x.toLowerCase().includes(j));
  if (has("knee") && /squat|lunge|jump|split/i.test(ex.name)) {
    return {
      ...ex,
      name: `${ex.name} → Box squat (knee-safe)`,
      note: "Substituted: reduced knee shear, controlled depth.",
    };
  }
  if (has("shoulder") && /overhead|press|snatch|dip/i.test(ex.name)) {
    return {
      ...ex,
      name: `${ex.name} → Landmine press (shoulder-safe)`,
      note: "Substituted: neutral grip, scapular-friendly path.",
    };
  }
  if ((has("back") || has("hip")) && /deadlift|good morning|barbell row/i.test(ex.name)) {
    return {
      ...ex,
      name: `${ex.name} → Chest-supported row / hip thrust`,
      note: "Substituted: removes axial spinal loading.",
    };
  }
  if (has("wrist") && /push-up|press|clean/i.test(ex.name)) {
    return {
      ...ex,
      name: `${ex.name} (neutral handles)`,
      note: "Neutral grip to spare the wrist.",
    };
  }
  if (has("ankle") && /jump|bound|sprint|calf/i.test(ex.name)) {
    return {
      ...ex,
      name: `${ex.name} → Low-impact sled / bike`,
      note: "Substituted: removes impact through the ankle.",
    };
  }
  if (has("elbow") && /curl|pushdown|chin/i.test(ex.name)) {
    return {
      ...ex,
      name: `${ex.name} (lighter, higher reps)`,
      note: "Tendon-friendly load, slow eccentric.",
    };
  }
  if (has("neck") && /shrug|overhead|row/i.test(ex.name)) {
    return {
      ...ex,
      name: `${ex.name} (supported, neutral neck)`,
      note: "Head supported, no cervical loading.",
    };
  }
  return ex;
}

/* ------------------------------------------------------------------ */
/* Sport transfer                                                      */
/* ------------------------------------------------------------------ */

function sportBlock(sport: string): Exercise[] {
  const s = (sport || "").toLowerCase();
  if (/foot|soccer|rugby|hockey|basket|handball/.test(s)) {
    return [
      {
        name: "Acceleration sprints 20 m",
        sets: 6,
        reps: "1",
        rest: 90,
        note: "Full recovery — quality over volume.",
      },
      { name: "Lateral bound + stick", sets: 4, reps: "4 / side", rest: 75 },
      {
        name: "Nordic hamstring curl",
        sets: 3,
        reps: "5",
        rest: 90,
        note: "Hamstring injury insurance.",
      },
    ];
  }
  if (/power|weight ?lift|strong/.test(s)) {
    return [
      { name: "Competition squat — top single", sets: 1, reps: "1 @ RPE 8", rest: 180 },
      { name: "Paused bench press", sets: 4, reps: "3", rest: 150 },
      { name: "Deficit deadlift", sets: 3, reps: "3", rest: 180 },
    ];
  }
  if (/run|marathon|triath|cycl|swim|endur/.test(s)) {
    return [
      { name: "Tempo run / ride 20 min", sets: 1, reps: "20 min @ threshold", rest: 0 },
      { name: "Single-leg calf raise", sets: 3, reps: "15 / side", rest: 60 },
      { name: "Copenhagen plank", sets: 3, reps: "30 s / side", rest: 45 },
    ];
  }
  if (/box|mma|martial|combat|wrest/.test(s)) {
    return [
      { name: "Med-ball rotational throw", sets: 5, reps: "5 / side", rest: 75 },
      { name: "Neck harness / isometrics", sets: 3, reps: "20 s each way", rest: 60 },
      { name: "Assault bike 10s / 50s", sets: 8, reps: "10 s max", rest: 50 },
    ];
  }
  if (/tennis|padel|squash|golf|volley|baseball/.test(s)) {
    return [
      { name: "Cable rotational chop", sets: 4, reps: "8 / side", rest: 60 },
      { name: "Shoulder external rotation", sets: 3, reps: "12 / side", rest: 45 },
      { name: "Skater bound", sets: 4, reps: "6 / side", rest: 75 },
    ];
  }
  return [
    { name: "Sled push", sets: 5, reps: "20 m", rest: 90 },
    { name: "Med-ball slam", sets: 4, reps: "8", rest: 60 },
    { name: "Farmer carry", sets: 4, reps: "40 m", rest: 75 },
  ];
}

/* ------------------------------------------------------------------ */
/* Goal-specific splits                                                */
/* ------------------------------------------------------------------ */

type Split = {
  day: string;
  title: string;
  focus: string;
  minutes: number;
  exercises: Exercise[];
}[];

function fatLossSplit(): Split {
  return [
    {
      day: "Mon",
      title: "Full body — Strength A",
      focus: "Compound strength, muscle retention",
      minutes: 55,
      exercises: [
        { name: "Back squat", sets: 4, reps: "6", rest: 150, tempo: "3-0-1" },
        { name: "Incline dumbbell press", sets: 3, reps: "8-10", rest: 90 },
        { name: "Chest-supported row", sets: 3, reps: "10", rest: 90 },
        { name: "Hanging knee raise", sets: 3, reps: "12", rest: 60 },
        { name: "Finisher: bike intervals", sets: 6, reps: "30 s hard / 90 s easy", rest: 0 },
      ],
    },
    {
      day: "Tue",
      title: "Conditioning — Zone 2",
      focus: "Fat oxidation, recovery",
      minutes: 40,
      exercises: [
        {
          name: "Zone 2 cardio (bike / incline walk)",
          sets: 1,
          reps: "35 min @ conversational pace",
          rest: 0,
        },
        { name: "Copenhagen plank", sets: 3, reps: "30 s / side", rest: 45 },
      ],
    },
    {
      day: "Thu",
      title: "Full body — Strength B",
      focus: "Hinge and vertical pull",
      minutes: 55,
      exercises: [
        { name: "Romanian deadlift", sets: 4, reps: "8", rest: 120, tempo: "3-1-1" },
        { name: "Overhead press", sets: 3, reps: "8", rest: 90 },
        { name: "Lat pulldown", sets: 3, reps: "10-12", rest: 75 },
        { name: "Walking lunge", sets: 3, reps: "10 / leg", rest: 75 },
        { name: "Finisher: farmer carry", sets: 4, reps: "40 m", rest: 60 },
      ],
    },
    {
      day: "Sat",
      title: "Metabolic circuit",
      focus: "Density work, high calorie burn",
      minutes: 45,
      exercises: [
        { name: "Kettlebell swing", sets: 5, reps: "15", rest: 45 },
        { name: "Push-up", sets: 5, reps: "12-15", rest: 45 },
        { name: "Goblet squat", sets: 5, reps: "12", rest: 45 },
        { name: "Rower intervals", sets: 6, reps: "250 m", rest: 60 },
      ],
    },
  ];
}

function muscleGainSplit(): Split {
  return [
    {
      day: "Mon",
      title: "Push — Chest, shoulders, triceps",
      focus: "Horizontal + vertical press",
      minutes: 65,
      exercises: [
        { name: "Barbell bench press", sets: 4, reps: "6-8", rest: 150, tempo: "3-1-1" },
        { name: "Seated dumbbell shoulder press", sets: 4, reps: "8-10", rest: 120 },
        { name: "Incline dumbbell fly", sets: 3, reps: "12-15", rest: 75 },
        { name: "Cable lateral raise", sets: 4, reps: "15", rest: 60 },
        { name: "Overhead triceps extension", sets: 3, reps: "10-12", rest: 60 },
      ],
    },
    {
      day: "Tue",
      title: "Pull — Back and biceps",
      focus: "Width and thickness",
      minutes: 65,
      exercises: [
        { name: "Weighted pull-up", sets: 4, reps: "6-8", rest: 150 },
        { name: "Barbell row", sets: 4, reps: "8", rest: 120 },
        { name: "Chest-supported row", sets: 3, reps: "10-12", rest: 90 },
        { name: "Face pull", sets: 3, reps: "15", rest: 60 },
        { name: "Incline curl", sets: 4, reps: "10-12", rest: 60 },
      ],
    },
    {
      day: "Thu",
      title: "Legs — Quad dominant",
      focus: "Quads and calves",
      minutes: 68,
      exercises: [
        { name: "Back squat", sets: 5, reps: "6-8", rest: 180, tempo: "3-0-1" },
        { name: "Bulgarian split squat", sets: 3, reps: "10 / leg", rest: 90 },
        { name: "Leg press", sets: 3, reps: "12-15", rest: 90 },
        { name: "Leg extension", sets: 3, reps: "15", rest: 60 },
        { name: "Standing calf raise", sets: 4, reps: "12-15", rest: 60 },
      ],
    },
    {
      day: "Fri",
      title: "Upper — Hypertrophy volume",
      focus: "Higher rep pump work",
      minutes: 55,
      exercises: [
        { name: "Incline dumbbell press", sets: 4, reps: "10-12", rest: 90 },
        { name: "Lat pulldown", sets: 4, reps: "12", rest: 75 },
        { name: "Cable fly", sets: 3, reps: "15", rest: 60 },
        { name: "Rope pushdown", sets: 3, reps: "15", rest: 45 },
        { name: "Hammer curl", sets: 3, reps: "12", rest: 45 },
      ],
    },
    {
      day: "Sat",
      title: "Legs — Posterior chain",
      focus: "Hamstrings and glutes",
      minutes: 58,
      exercises: [
        { name: "Romanian deadlift", sets: 4, reps: "8-10", rest: 150, tempo: "3-1-1" },
        { name: "Hip thrust", sets: 4, reps: "10", rest: 90 },
        { name: "Seated leg curl", sets: 3, reps: "12-15", rest: 60 },
        { name: "Back extension", sets: 3, reps: "15", rest: 60 },
      ],
    },
  ];
}

function performanceSplit(): Split {
  return [
    {
      day: "Mon",
      title: "Max strength — Lower",
      focus: "Force production",
      minutes: 65,
      exercises: [
        { name: "Trap-bar deadlift", sets: 5, reps: "3 @ RPE 8", rest: 180 },
        { name: "Back squat", sets: 4, reps: "4", rest: 180 },
        { name: "Nordic hamstring curl", sets: 3, reps: "5", rest: 90 },
        { name: "Pallof press", sets: 3, reps: "10 / side", rest: 60 },
      ],
    },
    {
      day: "Tue",
      title: "Power & speed",
      focus: "Rate of force development",
      minutes: 50,
      exercises: [
        { name: "Hang power clean", sets: 5, reps: "3", rest: 150 },
        { name: "Depth jump to box", sets: 4, reps: "4", rest: 120 },
        { name: "Acceleration sprints 20 m", sets: 6, reps: "1", rest: 120 },
      ],
    },
    {
      day: "Thu",
      title: "Max strength — Upper",
      focus: "Press and pull strength",
      minutes: 60,
      exercises: [
        { name: "Bench press", sets: 5, reps: "4", rest: 180 },
        { name: "Weighted pull-up", sets: 4, reps: "5", rest: 150 },
        { name: "Overhead press", sets: 3, reps: "6", rest: 120 },
        { name: "Face pull", sets: 3, reps: "15", rest: 60 },
      ],
    },
    {
      day: "Sat",
      title: "Sport transfer",
      focus: "Competition-specific qualities",
      minutes: 50,
      exercises: [],
    },
  ];
}

function recompSplit(): Split {
  return [
    {
      day: "Mon",
      title: "Upper — Strength",
      focus: "Heavy press and pull",
      minutes: 60,
      exercises: [
        { name: "Bench press", sets: 4, reps: "6", rest: 150 },
        { name: "Barbell row", sets: 4, reps: "8", rest: 120 },
        { name: "Overhead press", sets: 3, reps: "8", rest: 90 },
        { name: "Incline curl", sets: 3, reps: "12", rest: 60 },
      ],
    },
    {
      day: "Tue",
      title: "Lower — Strength",
      focus: "Squat pattern",
      minutes: 60,
      exercises: [
        { name: "Back squat", sets: 4, reps: "6", rest: 150 },
        { name: "Romanian deadlift", sets: 3, reps: "8", rest: 120 },
        { name: "Leg curl", sets: 3, reps: "12", rest: 60 },
        { name: "Standing calf raise", sets: 3, reps: "15", rest: 45 },
      ],
    },
    {
      day: "Thu",
      title: "Upper — Hypertrophy",
      focus: "Volume and pump",
      minutes: 55,
      exercises: [
        { name: "Incline dumbbell press", sets: 4, reps: "10-12", rest: 90 },
        { name: "Lat pulldown", sets: 4, reps: "12", rest: 75 },
        { name: "Cable lateral raise", sets: 3, reps: "15", rest: 45 },
        { name: "Rope pushdown", sets: 3, reps: "15", rest: 45 },
      ],
    },
    {
      day: "Fri",
      title: "Lower + Conditioning",
      focus: "Posterior chain and intervals",
      minutes: 55,
      exercises: [
        { name: "Hip thrust", sets: 4, reps: "10", rest: 90 },
        { name: "Walking lunge", sets: 3, reps: "10 / leg", rest: 75 },
        { name: "Bike intervals", sets: 8, reps: "40 s hard / 80 s easy", rest: 0 },
      ],
    },
  ];
}

function healthSplit(): Split {
  return [
    {
      day: "Mon",
      title: "Full body — Foundations",
      focus: "Movement quality, basic strength",
      minutes: 45,
      exercises: [
        { name: "Goblet squat", sets: 3, reps: "10", rest: 90 },
        { name: "Dumbbell bench press", sets: 3, reps: "10", rest: 90 },
        { name: "Chest-supported row", sets: 3, reps: "12", rest: 75 },
        { name: "Dead bug", sets: 3, reps: "10 / side", rest: 45 },
      ],
    },
    {
      day: "Wed",
      title: "Cardio + mobility",
      focus: "Heart health and range of motion",
      minutes: 40,
      exercises: [
        { name: "Brisk incline walk", sets: 1, reps: "30 min", rest: 0 },
        { name: "Hip flexor + thoracic mobility flow", sets: 2, reps: "6 min", rest: 30 },
      ],
    },
    {
      day: "Fri",
      title: "Full body — Foundations B",
      focus: "Hinge, push, carry",
      minutes: 45,
      exercises: [
        { name: "Romanian deadlift", sets: 3, reps: "10", rest: 90 },
        { name: "Landmine press", sets: 3, reps: "10 / side", rest: 75 },
        { name: "Lat pulldown", sets: 3, reps: "12", rest: 75 },
        { name: "Farmer carry", sets: 3, reps: "30 m", rest: 60 },
      ],
    },
  ];
}

function splitForGoal(goal: string): Split {
  switch (goal) {
    case "fat-loss":
      return fatLossSplit();
    case "muscle-gain":
      return muscleGainSplit();
    case "performance":
      return performanceSplit();
    case "recomposition":
      return recompSplit();
    default:
      return healthSplit();
  }
}

/* ------------------------------------------------------------------ */
/* Progression                                                         */
/* ------------------------------------------------------------------ */

const PHASES = [
  { name: "Week 1 — Accumulation", note: "Leave 3 reps in reserve. Own the technique." },
  { name: "Week 2 — Progression", note: "Add 2.5-5% load or one rep per set." },
  { name: "Week 3 — Intensification", note: "Top set to RPE 9. Back-offs stay strict." },
  { name: "Week 4 — Deload", note: "Two-thirds of the volume, same speed. Earn the next block." },
];

/** Which week of the 4-week block the user is in, from their onboarding date. */
export function currentPhase(o: Onboarding | null) {
  if (!o?.completedAt) return { index: 0, ...PHASES[0]! };
  const weeks = Math.floor((Date.now() - new Date(o.completedAt).getTime()) / (7 * 86_400_000));
  const index = ((weeks % 4) + 4) % 4;
  return { index, ...PHASES[index]! };
}

function applyProgression(ex: Exercise, phaseIndex: number): Exercise {
  if (phaseIndex === 3) {
    return {
      ...ex,
      sets: Math.max(1, Math.round(ex.sets * 0.6)),
      note: [ex.note, "Deload set count."].filter(Boolean).join(" "),
    };
  }
  if (phaseIndex === 2 && ex.sets > 2) {
    return { ...ex, note: [ex.note, "Top set to RPE 9."].filter(Boolean).join(" ") };
  }
  return ex;
}

/* ------------------------------------------------------------------ */
/* Training days                                                       */
/* ------------------------------------------------------------------ */

/** Which days people train, by how many days a week they picked (3 to 5). */
export const WEEK_DAYS: Record<number, string[]> = {
  3: ["Mon", "Wed", "Fri"],
  4: ["Mon", "Tue", "Thu", "Sat"],
  5: ["Mon", "Tue", "Wed", "Fri", "Sat"],
};

/** Sessions to drop first when someone trains fewer days than the split has. */
const DROP_FIRST = [
  "Upper — Hypertrophy volume",
  "Legs — Posterior chain",
  "Conditioning — Zone 2",
  "Power & speed",
  "Lower + Conditioning",
  "Cardio + mobility",
];

/** Easy days that fill the week when someone trains more days than the split has. */
const EASY_DAYS: Split = [
  {
    day: "",
    title: "Easy cardio + mobility",
    focus: "Recovery and range of motion",
    minutes: 35,
    exercises: [
      { name: "Zone 2 cardio (bike / incline walk)", sets: 1, reps: "25 min easy", rest: 0 },
      { name: "Hip flexor + thoracic mobility flow", sets: 2, reps: "5 min", rest: 30 },
    ],
  },
  {
    day: "",
    title: "Core + mobility",
    focus: "Trunk strength and recovery",
    minutes: 30,
    exercises: [
      { name: "Dead bug", sets: 3, reps: "10 / side", rest: 45 },
      { name: "Pallof press", sets: 3, reps: "10 / side", rest: 45 },
      { name: "Hip flexor + thoracic mobility flow", sets: 2, reps: "5 min", rest: 30 },
    ],
  },
];

/** The questionnaire keeps the answer in its notes, e.g. "Training days: 4 days". */
function chosenDays(o: Onboarding | null): number | null {
  const match = /Training days: (\d)/.exec(o?.otherConditions ?? "");
  return match ? Math.min(5, Number(match[1])) : null;
}

function fitToDays(split: Split, days: number | null): Split {
  const week = days ? WEEK_DAYS[days] : null;
  if (!week) return split;
  let sessions = split;
  for (const title of DROP_FIRST) {
    if (sessions.length <= week.length) break;
    sessions = sessions.filter((s) => s.title !== title);
  }
  sessions = sessions.slice(0, week.length);
  for (const easy of EASY_DAYS) {
    // Midweek, so hard sessions are not back to back.
    if (sessions.length < week.length)
      sessions = [...sessions.slice(0, 2), easy, ...sessions.slice(2)];
  }
  return sessions.map((s, i) => ({ ...s, day: week[i] ?? s.day }));
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export function buildPlan(o: Onboarding | null): Session[] {
  const goal = o?.goal ?? "health";
  const joints = o?.jointIssues ?? [];
  const asthma = (o?.asthma ?? "").trim().length > 0 && !/^no(ne)?$/i.test(o?.asthma ?? "");
  const lowSleep = (o?.sleepHours ?? 7) < 6;
  const beginner =
    (o?.activityLevel ?? "moderate") === "sedentary" || (o?.activityLevel ?? "") === "light";
  const phase = currentPhase(o);
  const sport = (o?.sport ?? "").trim();

  const split = fitToDays(splitForGoal(goal), chosenDays(o)).map((s) => ({
    ...s,
    exercises: s.exercises.length ? s.exercises : sportBlock(sport),
  }));

  // Everyone gets a dedicated sport-transfer finisher when a sport is named.
  const withSport: Split =
    sport && goal !== "performance"
      ? split.map((s, i) =>
          i === split.length - 1
            ? {
                ...s,
                focus: `${s.focus} · ${sport} transfer`,
                exercises: [...s.exercises, ...sportBlock(sport).slice(0, 2)],
              }
            : s,
        )
      : split;

  return withSport.map((s) => ({
    ...s,
    block: `${phase.name} — ${phase.note}`,
    minutes: beginner ? Math.round(s.minutes * 0.85) : s.minutes,
    exercises: s.exercises.map((raw) => {
      let ex = applyProgression(swapForJoints(raw, joints), phase.index);
      if (beginner && ex.sets > 3)
        ex = {
          ...ex,
          sets: 3,
          note: [ex.note, "Reduced volume: building your base first."].filter(Boolean).join(" "),
        };
      if (lowSleep && ex.rest > 0)
        ex = {
          ...ex,
          rest: ex.rest + 15,
          note: [ex.note, "Extra rest: sleep under 6 h."].filter(Boolean).join(" "),
        };
      if (asthma && /interval|sled|jump|bound|sprint|bike|row|assault/i.test(ex.name)) {
        ex = {
          ...ex,
          rest: ex.rest + 30,
          note: [ex.note, "Asthma protocol: extended rest, inhaler on hand, longer warm-up."]
            .filter(Boolean)
            .join(" "),
        };
      }
      return ex;
    }),
  }));
}

export function medicalFlags(o: Onboarding | null): string[] {
  if (!o) return [];
  const out: string[] = [];
  if (o.jointIssues?.length) out.push(`Joint care: ${o.jointIssues.join(", ")}`);
  if (o.injuries?.trim()) out.push("Injury history logged");
  if (o.fractures?.trim()) out.push("Fracture history logged");
  if (o.asthma?.trim() && !/^no(ne)?$/i.test(o.asthma)) out.push("Asthma protocol active");
  if (o.medication?.trim() && !/^no(ne)?$/i.test(o.medication)) out.push("Medication on file");
  if ((o.sleepHours ?? 7) < 6) out.push("Low sleep — recovery adjusted");
  return out;
}
