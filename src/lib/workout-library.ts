/**
 * Exercise library + recommendation algorithm.
 *
 * Shared by the API routes and the client so both sides reason about the same
 * catalogue. Every exercise declares the equipment it needs, its primary
 * muscle group, the goals it serves and the minimum experience level, which is
 * everything the recommender needs to filter and rank.
 */
import { z } from "zod";
import { EQUIPMENT_OPTIONS, EXPERIENCE_LEVELS, FITNESS_GOALS, experienceIds } from "./program-fit";

export const MUSCLE_GROUPS = [
  "chest",
  "back",
  "shoulders",
  "quads",
  "hamstrings",
  "glutes",
  "arms",
  "core",
  "full-body",
  "conditioning",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export type EquipmentId = (typeof EQUIPMENT_OPTIONS)[number]["id"];
export type GoalId = (typeof FITNESS_GOALS)[number]["id"];
export type ExperienceId = (typeof EXPERIENCE_LEVELS)[number]["id"];

export type Exercise = {
  id: string;
  name: string;
  /** Equipment the movement requires. A full gym covers everything. */
  equipment: EquipmentId;
  primaryMuscle: MuscleGroup;
  /** Goals this movement serves well. */
  goals: GoalId[];
  /** Minimum experience required. */
  minExperience: ExperienceId;
  /** Compound lifts anchor a session; accessories fill it out. */
  pattern: "compound" | "accessory" | "conditioning";
  cue: string;
  /** Optional looping demo clip. Empty means the UI shows a coaching card. */
  videoUrl?: string;
};

const EXPERIENCE_RANK: Record<ExperienceId, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

export const EXERCISES: Exercise[] = [
  // Chest
  {
    id: "push-up",
    name: "Push-up",
    equipment: "bodyweight",
    primaryMuscle: "chest",
    goals: ["weight-loss", "muscle-gain", "general-health", "endurance"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Ribs down, elbows at 45 degrees, full lockout.",
  },
  {
    id: "db-bench-press",
    name: "Dumbbell bench press",
    equipment: "dumbbells",
    primaryMuscle: "chest",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Shoulder blades pinned, control the descent.",
  },
  {
    id: "barbell-bench-press",
    name: "Barbell bench press",
    equipment: "barbell",
    primaryMuscle: "chest",
    goals: ["muscle-gain"],
    minExperience: "intermediate",
    pattern: "compound",
    cue: "Bar to lower chest, drive the floor away.",
  },
  {
    id: "band-chest-press",
    name: "Band chest press",
    equipment: "resistance-bands",
    primaryMuscle: "chest",
    goals: ["weight-loss", "general-health"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Squeeze at the front, resist on the way back.",
  },
  {
    id: "cable-fly",
    name: "Cable fly",
    equipment: "full-gym",
    primaryMuscle: "chest",
    goals: ["muscle-gain"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Soft elbows, hug the midline.",
  },

  // Back
  {
    id: "inverted-row",
    name: "Inverted row",
    equipment: "bodyweight",
    primaryMuscle: "back",
    goals: ["weight-loss", "muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Body in one line, pull chest to the bar.",
  },
  {
    id: "db-row",
    name: "Dumbbell row",
    equipment: "dumbbells",
    primaryMuscle: "back",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Drive the elbow to the hip, no twisting.",
  },
  {
    id: "band-row",
    name: "Band row",
    equipment: "resistance-bands",
    primaryMuscle: "back",
    goals: ["weight-loss", "general-health", "endurance"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Pull to the ribs, pause for a beat.",
  },
  {
    id: "barbell-row",
    name: "Barbell row",
    equipment: "barbell",
    primaryMuscle: "back",
    goals: ["muscle-gain"],
    minExperience: "intermediate",
    pattern: "compound",
    cue: "Hinge to 45 degrees, bar to the navel.",
  },
  {
    id: "lat-pulldown",
    name: "Lat pulldown",
    equipment: "full-gym",
    primaryMuscle: "back",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Chest tall, elbows down not back.",
  },

  // Shoulders
  {
    id: "pike-push-up",
    name: "Pike push-up",
    equipment: "bodyweight",
    primaryMuscle: "shoulders",
    goals: ["muscle-gain", "general-health"],
    minExperience: "intermediate",
    pattern: "compound",
    cue: "Hips high, crown of the head to the floor.",
  },
  {
    id: "db-shoulder-press",
    name: "Dumbbell shoulder press",
    equipment: "dumbbells",
    primaryMuscle: "shoulders",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Brace the ribs, press without arching.",
  },
  {
    id: "band-lateral-raise",
    name: "Band lateral raise",
    equipment: "resistance-bands",
    primaryMuscle: "shoulders",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Lead with the elbow, stop at shoulder height.",
  },
  {
    id: "overhead-press",
    name: "Barbell overhead press",
    equipment: "barbell",
    primaryMuscle: "shoulders",
    goals: ["muscle-gain"],
    minExperience: "intermediate",
    pattern: "compound",
    cue: "Glutes tight, head through at the top.",
  },

  // Quads / hamstrings / glutes
  {
    id: "bodyweight-squat",
    name: "Bodyweight squat",
    equipment: "bodyweight",
    primaryMuscle: "quads",
    goals: ["weight-loss", "general-health", "endurance"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Knees track the toes, full depth.",
  },
  {
    id: "db-goblet-squat",
    name: "Goblet squat",
    equipment: "dumbbells",
    primaryMuscle: "quads",
    goals: ["muscle-gain", "weight-loss", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Elbows inside the knees, chest proud.",
  },
  {
    id: "barbell-back-squat",
    name: "Barbell back squat",
    equipment: "barbell",
    primaryMuscle: "quads",
    goals: ["muscle-gain"],
    minExperience: "intermediate",
    pattern: "compound",
    cue: "Brace hard, sit between the hips.",
  },
  {
    id: "leg-press",
    name: "Leg press",
    equipment: "full-gym",
    primaryMuscle: "quads",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Feet mid-platform, no lower-back rounding.",
  },
  {
    id: "band-squat",
    name: "Band squat",
    equipment: "resistance-bands",
    primaryMuscle: "quads",
    goals: ["weight-loss", "general-health"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Push the knees out against the band.",
  },
  {
    id: "nordic-curl",
    name: "Nordic hamstring curl",
    equipment: "bodyweight",
    primaryMuscle: "hamstrings",
    goals: ["muscle-gain", "endurance"],
    minExperience: "advanced",
    pattern: "accessory",
    cue: "Lower slowly, hips locked out.",
  },
  {
    id: "db-rdl",
    name: "Dumbbell Romanian deadlift",
    equipment: "dumbbells",
    primaryMuscle: "hamstrings",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "compound",
    cue: "Push the hips back, feel the stretch.",
  },
  {
    id: "barbell-deadlift",
    name: "Barbell deadlift",
    equipment: "barbell",
    primaryMuscle: "hamstrings",
    goals: ["muscle-gain"],
    minExperience: "intermediate",
    pattern: "compound",
    cue: "Bar on the shins, wedge in, then stand.",
  },
  {
    id: "hip-thrust",
    name: "Hip thrust",
    equipment: "bodyweight",
    primaryMuscle: "glutes",
    goals: ["muscle-gain", "general-health", "weight-loss"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Chin tucked, squeeze at the top.",
  },
  {
    id: "band-hip-thrust",
    name: "Band hip thrust",
    equipment: "resistance-bands",
    primaryMuscle: "glutes",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Knees out, pause for two seconds.",
  },
  {
    id: "cable-kickback",
    name: "Cable kickback",
    equipment: "full-gym",
    primaryMuscle: "glutes",
    goals: ["muscle-gain"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Move from the hip, not the spine.",
  },

  // Arms
  {
    id: "diamond-push-up",
    name: "Diamond push-up",
    equipment: "bodyweight",
    primaryMuscle: "arms",
    goals: ["muscle-gain", "general-health"],
    minExperience: "intermediate",
    pattern: "accessory",
    cue: "Elbows tight to the ribs.",
  },
  {
    id: "db-curl",
    name: "Dumbbell curl",
    equipment: "dumbbells",
    primaryMuscle: "arms",
    goals: ["muscle-gain"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "No swinging, control the lowering.",
  },
  {
    id: "band-curl",
    name: "Band curl",
    equipment: "resistance-bands",
    primaryMuscle: "arms",
    goals: ["muscle-gain", "general-health"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Slow eccentric, full squeeze.",
  },
  {
    id: "rope-pushdown",
    name: "Rope pushdown",
    equipment: "full-gym",
    primaryMuscle: "arms",
    goals: ["muscle-gain"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Elbows pinned, split the rope.",
  },

  // Core
  {
    id: "plank",
    name: "Plank",
    equipment: "bodyweight",
    primaryMuscle: "core",
    goals: ["weight-loss", "general-health", "endurance", "muscle-gain"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Ribs down, glutes on, breathe.",
  },
  {
    id: "dead-bug",
    name: "Dead bug",
    equipment: "bodyweight",
    primaryMuscle: "core",
    goals: ["general-health", "endurance"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Lower back glued to the floor.",
  },
  {
    id: "db-suitcase-carry",
    name: "Suitcase carry",
    equipment: "dumbbells",
    primaryMuscle: "core",
    goals: ["general-health", "muscle-gain"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Stand tall, resist the lean.",
  },
  {
    id: "cable-pallof",
    name: "Pallof press",
    equipment: "full-gym",
    primaryMuscle: "core",
    goals: ["general-health", "endurance"],
    minExperience: "beginner",
    pattern: "accessory",
    cue: "Fight the rotation, exhale on the press.",
  },

  // Conditioning
  {
    id: "burpee",
    name: "Burpee",
    equipment: "bodyweight",
    primaryMuscle: "conditioning",
    goals: ["weight-loss", "endurance"],
    minExperience: "beginner",
    pattern: "conditioning",
    cue: "Smooth pace, land soft.",
  },
  {
    id: "mountain-climber",
    name: "Mountain climbers",
    equipment: "bodyweight",
    primaryMuscle: "conditioning",
    goals: ["weight-loss", "endurance", "general-health"],
    minExperience: "beginner",
    pattern: "conditioning",
    cue: "Hips low, quick feet.",
  },
  {
    id: "db-thruster",
    name: "Dumbbell thruster",
    equipment: "dumbbells",
    primaryMuscle: "full-body",
    goals: ["weight-loss", "endurance", "muscle-gain"],
    minExperience: "intermediate",
    pattern: "conditioning",
    cue: "One movement from squat to press.",
  },
  {
    id: "rower-intervals",
    name: "Rowing intervals",
    equipment: "full-gym",
    primaryMuscle: "conditioning",
    goals: ["weight-loss", "endurance"],
    minExperience: "beginner",
    pattern: "conditioning",
    cue: "Legs, hips, arms — then reverse.",
  },
];

export function getExercise(id: string): Exercise | undefined {
  return EXERCISES.find((e) => e.id === id);
}

/** A full gym covers every other equipment class. */
export function equipmentAvailable(exercise: Exercise, owned: readonly string[]): boolean {
  if (owned.includes(exercise.equipment)) return true;
  if (owned.includes("full-gym") && exercise.equipment !== "full-gym") return true;
  // Bodyweight movements always stay available.
  return exercise.equipment === "bodyweight";
}

function experienceAllows(exercise: Exercise, level: ExperienceId): boolean {
  return EXPERIENCE_RANK[exercise.minExperience] <= EXPERIENCE_RANK[level];
}

export type PlannedExercise = {
  exerciseId: string;
  name: string;
  primaryMuscle: MuscleGroup;
  equipment: EquipmentId;
  cue: string;
  videoUrl: string | null;
  sets: number;
  reps: string;
  restSeconds: number;
};

export type WorkoutDay = {
  id: string;
  title: string;
  focus: MuscleGroup[];
  estimatedMinutes: number;
  exercises: PlannedExercise[];
};

export type WorkoutPlan = {
  goal: GoalId;
  experienceLevel: ExperienceId;
  equipment: string[];
  daysPerWeek: number;
  notes: string[];
  days: WorkoutDay[];
};

/** Goal-driven set/rep/rest prescription. */
function prescription(goal: GoalId, pattern: Exercise["pattern"], level: ExperienceId) {
  const base = { sets: 3, reps: "8-12", restSeconds: 75 };
  if (pattern === "conditioning") return { sets: 4, reps: "40s work", restSeconds: 30 };

  if (goal === "muscle-gain") {
    Object.assign(
      base,
      pattern === "compound"
        ? { sets: 4, reps: "6-10", restSeconds: 120 }
        : { sets: 3, reps: "10-14", restSeconds: 75 },
    );
  } else if (goal === "weight-loss") {
    Object.assign(base, { sets: 3, reps: "12-15", restSeconds: 45 });
  } else if (goal === "endurance") {
    Object.assign(base, { sets: 3, reps: "15-20", restSeconds: 40 });
  } else {
    Object.assign(base, { sets: 3, reps: "10-12", restSeconds: 60 });
  }

  if (level === "beginner") base.sets = Math.max(2, base.sets - 1);
  if (level === "advanced" && pattern === "compound") base.sets += 1;
  return base;
}

const SPLITS: Record<GoalId, { title: string; focus: MuscleGroup[] }[]> = {
  "muscle-gain": [
    { title: "Push", focus: ["chest", "shoulders", "arms"] },
    { title: "Pull", focus: ["back", "arms", "core"] },
    { title: "Legs", focus: ["quads", "hamstrings", "glutes"] },
    { title: "Upper volume", focus: ["chest", "back", "shoulders"] },
  ],
  "weight-loss": [
    { title: "Full body + conditioning", focus: ["quads", "back", "conditioning"] },
    { title: "Upper body circuit", focus: ["chest", "back", "shoulders", "conditioning"] },
    { title: "Lower body circuit", focus: ["quads", "glutes", "core", "conditioning"] },
  ],
  endurance: [
    { title: "Aerobic strength", focus: ["conditioning", "quads", "core"] },
    { title: "Posterior chain", focus: ["hamstrings", "back", "core"] },
    { title: "Engine builder", focus: ["conditioning", "full-body", "core"] },
  ],
  "general-health": [
    { title: "Full body A", focus: ["quads", "chest", "back", "core"] },
    { title: "Full body B", focus: ["hamstrings", "shoulders", "back", "core"] },
    { title: "Movement + conditioning", focus: ["glutes", "core", "conditioning"] },
  ],
};

const DAYS_PER_WEEK: Record<ExperienceId, number> = { beginner: 3, intermediate: 4, advanced: 4 };

export type RecommendationInput = {
  goal: GoalId;
  experienceLevel: ExperienceId;
  equipment: string[];
};

/**
 * Recommendation algorithm.
 *
 * 1. Filter the catalogue to exercises whose equipment the user owns and whose
 *    minimum experience they meet.
 * 2. Pick a split matching the goal.
 * 3. For each training day, fill the focus muscles with the best-ranked
 *    available movement (compound first, goal match preferred).
 */
export function recommendWorkoutPlan(input: RecommendationInput): WorkoutPlan {
  const owned = input.equipment.length > 0 ? input.equipment : ["bodyweight"];
  const pool = EXERCISES.filter(
    (e) => equipmentAvailable(e, owned) && experienceAllows(e, input.experienceLevel),
  );

  const score = (e: Exercise) =>
    (e.goals.includes(input.goal) ? 4 : 0) +
    (e.pattern === "compound" ? 2 : e.pattern === "conditioning" ? 1 : 0) +
    (e.equipment === "bodyweight" ? 0 : 1);

  const split = SPLITS[input.goal];
  const dayCount = Math.min(split.length, DAYS_PER_WEEK[input.experienceLevel]);
  const used = new Set<string>();

  const days: WorkoutDay[] = split.slice(0, dayCount).map((day, index) => {
    const picks: Exercise[] = [];

    for (const muscle of day.focus) {
      const candidates = pool
        .filter((e) => e.primaryMuscle === muscle && !used.has(e.id))
        .sort((a, b) => score(b) - score(a));
      const first = candidates[0];
      if (first) {
        picks.push(first);
        used.add(first.id);
      }
      const second = candidates[1];
      if (second && day.focus.length <= 3) {
        picks.push(second);
        used.add(second.id);
      }
    }

    // Top up so every session has at least four movements.
    if (picks.length < 4) {
      const onFocus = pool
        .filter((e) => day.focus.includes(e.primaryMuscle))
        .sort((a, b) => score(b) - score(a));
      // Rotate so a later day does not repeat an earlier day's opener verbatim.
      const rotated = [...onFocus.slice(index % Math.max(1, onFocus.length)), ...onFocus];
      for (const e of [...rotated, ...[...pool].sort((a, b) => score(b) - score(a))]) {
        if (picks.length >= 4) break;
        if (picks.some((p) => p.id === e.id)) continue;
        picks.push(e);
      }
    }

    const exercises: PlannedExercise[] = picks.map((e) => {
      const rx = prescription(input.goal, e.pattern, input.experienceLevel);
      return {
        exerciseId: e.id,
        name: e.name,
        primaryMuscle: e.primaryMuscle,
        equipment: e.equipment,
        cue: e.cue,
        videoUrl: e.videoUrl ?? null,
        sets: rx.sets,
        reps: rx.reps,
        restSeconds: rx.restSeconds,
      };
    });

    return {
      id: `day-${index + 1}`,
      title: day.title,
      focus: day.focus,
      estimatedMinutes: exercises.reduce(
        (m, e) => m + e.sets * 2 + Math.round((e.sets * e.restSeconds) / 60),
        10,
      ),
      exercises,
    };
  });

  const notes = [
    `Filtered to ${pool.length} movements you can actually do with your kit.`,
    input.experienceLevel === "beginner"
      ? "Sets are trimmed while the technique settles — volume climbs after week two."
      : "Add load only when every set hits the top of the rep range.",
  ];

  return {
    goal: input.goal,
    experienceLevel: input.experienceLevel,
    equipment: owned,
    daysPerWeek: dayCount,
    notes,
    days,
  };
}

/** POST /api/v1/exercises/substitutes body. */
export const substitutesRequestSchema = z.object({
  exerciseId: z.string().min(1).max(64),
  /** Optional override; defaults to the saved profile's equipment. */
  equipment: z.array(z.string().min(1).max(32)).max(10).optional(),
  experienceLevel: z.enum(experienceIds).optional(),
  limit: z.number().int().min(1).max(10).optional(),
});

export type SubstituteCandidate = PlannedExercise & { reason: string };

/**
 * Swap logic: same primary muscle group, equipment the user owns, experience
 * they've earned — ranked by goal fit and matching movement pattern.
 */
export function findSubstitutes(args: {
  exerciseId: string;
  equipment: string[];
  experienceLevel: ExperienceId;
  goal?: GoalId | undefined;
  limit?: number | undefined;
}): SubstituteCandidate[] {
  const original = getExercise(args.exerciseId);
  if (!original) return [];
  const owned = args.equipment.length > 0 ? args.equipment : ["bodyweight"];

  return EXERCISES.filter(
    (e) =>
      e.id !== original.id &&
      e.primaryMuscle === original.primaryMuscle &&
      equipmentAvailable(e, owned) &&
      experienceAllows(e, args.experienceLevel),
  )
    .map((e) => {
      const rx = prescription(args.goal ?? "general-health", e.pattern, args.experienceLevel);
      const rank =
        (e.pattern === original.pattern ? 3 : 0) +
        (args.goal && e.goals.includes(args.goal) ? 2 : 0) +
        (e.equipment === original.equipment ? 1 : 0);
      return {
        rank,
        candidate: {
          exerciseId: e.id,
          name: e.name,
          primaryMuscle: e.primaryMuscle,
          equipment: e.equipment,
          cue: e.cue,
          videoUrl: e.videoUrl ?? null,
          sets: rx.sets,
          reps: rx.reps,
          restSeconds: rx.restSeconds,
          reason: `Same ${e.primaryMuscle} focus${e.equipment === original.equipment ? ", same kit" : `, uses ${e.equipment.replace("-", " ")}`}`,
        } satisfies SubstituteCandidate,
      };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, args.limit ?? 5)
    .map((r) => r.candidate);
}
