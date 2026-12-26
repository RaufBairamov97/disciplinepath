/** How each exercise is shown to people: a short name, plain numbers, one tip and a picture. */
import benchPress from "@/assets/exercises/bench-press-form.jpg";
import carry from "@/assets/exercises/carry-form.jpg";
import bike from "@/assets/exercises/conditioning-form.jpg";
import bike2 from "@/assets/exercises/conditioning-form-female.jpg";
import plank from "@/assets/exercises/core-form.jpg";
import hinge from "@/assets/exercises/hinge-form.jpg";
import lunge from "@/assets/exercises/lunge-form.jpg";
import lunge2 from "@/assets/exercises/lunge-form-female.jpg";
import overhead from "@/assets/exercises/overhead-press-form.jpg";
import overhead2 from "@/assets/exercises/overhead-press-form-female.jpg";
import pushUp from "@/assets/exercises/push-form.jpg";
import row from "@/assets/exercises/row-form.jpg";
import row2 from "@/assets/exercises/row-form-female.jpg";
import squat from "@/assets/exercises/squat-form.jpg";
import squat2 from "@/assets/exercises/squat-form-female.jpg";
import pulldown from "@/assets/exercises/vertical-pull-form.jpg";
import type { Exercise } from "./dp-workouts";

type Guide = {
  match: RegExp;
  tip: string;
  /** Only pictures that really show this move. None is better than a wrong one. */
  photos?: string[];
};

/** First match wins, so the exact names come before the general ones. */
const GUIDES: Guide[] = [
  {
    match: /split squat|walking lunge/i,
    tip: "Stay tall. Drop your back knee straight down.",
    photos: [lunge, lunge2],
  },
  {
    match: /squat/i,
    tip: "Chest up. Push your knees out over your toes.",
    photos: [squat, squat2],
  },
  { match: /leg press/i, tip: "Keep your lower back on the pad. Do not lock your knees." },
  { match: /leg extension/i, tip: "Lift until your legs are straight. Lower slowly." },
  { match: /nordic/i, tip: "Lower yourself as slowly as you can. Catch with your hands." },
  { match: /leg curl/i, tip: "Pull your heels to you. Let them back slowly." },
  { match: /calf raise/i, tip: "Go all the way up. Hold for one second." },
  { match: /hip thrust/i, tip: "Push through your heels. Squeeze at the top." },
  { match: /back extension/i, tip: "Lift until your body is straight. No higher." },
  { match: /deadlift/i, tip: "Push your hips back. Keep your back flat.", photos: [hinge] },
  { match: /kettlebell swing/i, tip: "Snap your hips. Your arms only guide the weight." },
  {
    match: /(bench|incline dumbbell) press/i,
    tip: "Feet flat on the floor. Lower the weight slowly.",
    photos: [benchPress],
  },
  { match: /fly/i, tip: "Keep a small bend in your elbows. Bring your hands together." },
  {
    match: /push-up/i,
    tip: "Keep your body in one straight line.",
    photos: [pushUp],
  },
  { match: /landmine press/i, tip: "Press up and forward. Keep your ribs down." },
  { match: /pallof/i, tip: "Press straight out. Do not let the cable turn you." },
  { match: /triceps extension/i, tip: "Keep your elbows still. Only your arms move." },
  {
    match: /overhead press|shoulder press/i,
    tip: "Tighten your stomach. Do not lean back.",
    photos: [overhead, overhead2],
  },
  { match: /lateral raise/i, tip: "Lift to shoulder height. Lower slowly." },
  { match: /pushdown/i, tip: "Elbows by your sides. Push until your arms are straight." },
  { match: /external rotation/i, tip: "Elbow by your side. Turn your hand out slowly." },
  { match: /pulldown/i, tip: "Chest up. Pull your elbows to your sides.", photos: [pulldown] },
  { match: /pull-up/i, tip: "Start from a full hang. Get your chin over the bar." },
  { match: /face pull/i, tip: "Pull to your eyes. Elbows high." },
  { match: /incline curl|hammer curl/i, tip: "Keep your elbows still. Lower slowly." },
  { match: /rower/i, tip: "Push with your legs first. Then pull with your arms." },
  {
    match: /\brow\b/i,
    tip: "Back flat. Pull your elbow to your hip.",
    photos: [row, row2],
  },
  { match: /copenhagen/i, tip: "Top foot on the bench. Keep your hips up." },
  { match: /plank/i, tip: "Straight line from head to heels. Keep breathing.", photos: [plank] },
  { match: /dead bug/i, tip: "Keep your lower back on the floor. Move slowly." },
  { match: /knee raise/i, tip: "Lift your knees without swinging." },
  { match: /chop/i, tip: "Turn from your hips. Keep your arms long." },
  { match: /mobility|stretch/i, tip: "Move slowly. Stretch, but it should not hurt." },
  { match: /carry/i, tip: "Stand tall. Take short, steady steps.", photos: [carry] },
  { match: /sled/i, tip: "Lean in. Push the floor away with each step." },
  { match: /tempo run/i, tip: "Hard but steady. You can say a few words, no more." },
  { match: /bike|zone 2/i, tip: "Keep a steady rhythm.", photos: [bike, bike2] },
  { match: /walk/i, tip: "Walk fast. You should still be able to talk." },
  { match: /sprint/i, tip: "Run as fast as you can. Rest fully after each one." },
  { match: /clean/i, tip: "Jump the bar up. Catch it on your shoulders." },
  { match: /jump|bound/i, tip: "Land softly with bent knees. Hold still." },
  { match: /slam|throw/i, tip: "Use your whole body, not only your arms." },
  { match: /neck/i, tip: "Push gently. Your head should not move." },
];

const GENERAL_TIP = "Move slowly and with control. Stop if it hurts.";

const guideFor = (name: string) => GUIDES.find((g) => g.match.test(name));

const SHORT_NAMES: [RegExp, string][] = [
  [/^Zone 2 cardio.*/, "Easy bike or incline walk"],
  [/^Hip flexor \+ thoracic mobility flow/, "Hip and back stretches"],
  [/^Tempo run \/ ride 20 min/, "Steady run or bike"],
  [/^Competition squat — top single/, "Heavy squat"],
  [/^Lateral bound \+ stick/, "Side jump and hold"],
  [/^Assault bike.*/, "Bike sprints"],
  [/^Neck harness \/ isometrics/, "Neck holds"],
  [/^Low-impact sled \/ bike/, "Easy bike"],
  [/^Acceleration sprints 20 m/, "20 m sprints"],
];

const shorten = (name: string) => {
  const plain = name
    .replace(/^Finisher: (.)/, (_, first: string) => first.toUpperCase())
    // Only what the app adds itself. A coach can write "Squat (slow)".
    .replace(
      / \((knee-safe|shoulder-safe|neutral handles|lighter, higher reps|supported, neutral neck)\)$/,
      "",
    )
    .trim();
  return SHORT_NAMES.find(([match]) => match.test(plain))?.[1] ?? plain;
};

/** "3 @ RPE 8" and "10 / side" in words anyone knows. */
function plainReps(reps: string) {
  return reps
    .replace(/ ?@ RPE 8/, ", heavy")
    .replace(/ ?@ conversational pace/, ", easy enough to talk")
    .replace(/ ?@ threshold/, ", hard but steady")
    .replace(/ \/ (side|leg)/, " each $1")
    .replace(" hard / ", " hard, ")
    .replace(/(\d) s\b/g, "$1 sec")
    .replace(/(\d)-(\d)/g, "$1 to $2");
}

function amount({ sets, reps }: Exercise) {
  if (reps === "1") return `${sets} times`;
  const each = plainReps(reps);
  if (sets === 1) return /^\d+,/.test(each) ? each.replace(/^(\d+),/, "$1 time,") : each;
  return `${sets} sets of ${each}`;
}

/** For the coach to pick from. */
export const EXERCISE_NAMES = [
  "Back squat",
  "Goblet squat",
  "Box squat",
  "Bulgarian split squat",
  "Walking lunge",
  "Leg press",
  "Leg extension",
  "Leg curl",
  "Nordic hamstring curl",
  "Hip thrust",
  "Back extension",
  "Romanian deadlift",
  "Trap-bar deadlift",
  "Kettlebell swing",
  "Standing calf raise",
  "Barbell bench press",
  "Dumbbell bench press",
  "Incline dumbbell press",
  "Push-up",
  "Cable fly",
  "Overhead press",
  "Seated dumbbell shoulder press",
  "Landmine press",
  "Cable lateral raise",
  "Lat pulldown",
  "Pull-up",
  "Barbell row",
  "Chest-supported row",
  "Face pull",
  "Incline curl",
  "Hammer curl",
  "Rope pushdown",
  "Overhead triceps extension",
  "Shoulder external rotation",
  "Plank",
  "Copenhagen plank",
  "Dead bug",
  "Pallof press",
  "Hanging knee raise",
  "Cable rotational chop",
  "Farmer carry",
  "Sled push",
  "Med-ball slam",
  "Box jump",
  "20 m sprints",
  "Rower intervals",
  "Bike intervals",
  "Easy bike",
  "Brisk incline walk",
  "Hip and back stretches",
];

export type ShownExercise = {
  name: string;
  /** "3 sets of 10". */
  amount: string;
  reps: string;
  sets: number;
  rest: number;
  tip: string;
  /** What this replaces, when their answers ruled out the usual exercise. */
  insteadOf: string | undefined;
  note: string | undefined;
  photo: string | undefined;
};

/** A workout as people see it. No picture is shown twice in one workout. */
export function showExercises(exercises: Exercise[]): ShownExercise[] {
  const used = new Set<string>();
  return exercises.map((ex) => {
    const [usual = "", swapped] = ex.name.split(" → ");
    const name = shorten(swapped ?? usual);
    const guide = guideFor(name);
    const photo = guide?.photos?.find((p) => !used.has(p));
    if (photo) used.add(photo);
    return {
      name,
      amount: amount(ex),
      reps: ex.reps === "1" ? "1" : plainReps(ex.reps),
      sets: ex.sets,
      rest: ex.rest,
      tip: guide?.tip ?? GENERAL_TIP,
      insteadOf: swapped ? shorten(usual) : undefined,
      note: ex.note,
      photo,
    };
  });
}
