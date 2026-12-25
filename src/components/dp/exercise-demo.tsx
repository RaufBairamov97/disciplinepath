import benchPressForm from "@/assets/exercises/bench-press-form.jpg";
import carryForm from "@/assets/exercises/carry-form.jpg";
import conditioningForm from "@/assets/exercises/conditioning-form.jpg";
import conditioningFormFemale from "@/assets/exercises/conditioning-form-female.jpg";
import coreFormFemale from "@/assets/exercises/core-form-female.jpg";
import hingeForm from "@/assets/exercises/hinge-form.jpg";
import lungeFormFemale from "@/assets/exercises/lunge-form-female.jpg";
import overheadPressFormFemale from "@/assets/exercises/overhead-press-form-female.jpg";
import pushForm from "@/assets/exercises/push-form.jpg";
import rowFormFemale from "@/assets/exercises/row-form-female.jpg";
import squatFormFemale from "@/assets/exercises/squat-form-female.jpg";
import verticalPullForm from "@/assets/exercises/vertical-pull-form.jpg";

type Demonstration = {
  image: string;
  label: string;
  cue: string;
};

const demonstrations: Array<{ match: RegExp; value: Demonstration }> = [
  {
    match: /squat|leg press|leg extension/i,
    value: {
      image: squatFormFemale,
      label: "Squat pattern",
      cue: "Brace first. Keep your knees tracking over your toes.",
    },
  },
  {
    match: /deadlift|hinge|good morning|kettlebell swing|leg curl|back extension|hip thrust/i,
    value: {
      image: hingeForm,
      label: "Hip hinge pattern",
      cue: "Push your hips back and keep your spine long.",
    },
  },
  {
    match: /lunge|split squat|bound|skater/i,
    value: {
      image: lungeFormFemale,
      label: "Single-leg pattern",
      cue: "Stay tall and keep the working knee in line with your foot.",
    },
  },
  {
    match: /bench press|dumbbell press|incline.*press|cable fly|dumbbell fly/i,
    value: {
      image: benchPressForm,
      label: "Chest press pattern",
      cue: "Set your shoulders, plant your feet, and lower with control.",
    },
  },
  {
    match: /push-up|push up|dip/i,
    value: {
      image: pushForm,
      label: "Push-up pattern",
      cue: "Keep one straight line from head to heel; elbows stay near 45°.",
    },
  },
  {
    match:
      /overhead|shoulder press|landmine press|lateral raise|external rotation|triceps extension|pushdown/i,
    value: {
      image: overheadPressFormFemale,
      label: "Shoulder press pattern",
      cue: "Brace your ribs and finish overhead without leaning back.",
    },
  },
  {
    match: /pulldown|pull-up|pull up|chin-up|chin up/i,
    value: {
      image: verticalPullForm,
      label: "Vertical pull pattern",
      cue: "Keep your chest tall and drive your elbows toward your sides.",
    },
  },
  {
    match: /row|face pull|curl/i,
    value: {
      image: rowFormFemale,
      label: "Pull pattern",
      cue: "Keep your torso still and pull your elbow toward your hip.",
    },
  },
  {
    match: /plank|dead bug|knee raise|pallof|chop|core|mobility/i,
    value: {
      image: coreFormFemale,
      label: "Core control",
      cue: "Keep your ribs down, pelvis steady, and breathe behind the brace.",
    },
  },
  {
    match: /carry|sled/i,
    value: {
      image: carryForm,
      label: "Loaded carry pattern",
      cue: "Stand tall, keep your shoulders level, and take controlled steps.",
    },
  },
  {
    match: /bike|rower|cardio|walk|run|sprint|interval|assault|jump|clean|slam/i,
    value: {
      image: conditioningFormFemale,
      label: "Conditioning pattern",
      cue: "Stay braced and smooth; increase pace without losing position.",
    },
  },
];

const fallback: Demonstration = {
  image: coreFormFemale,
  label: "Controlled movement",
  cue: "Move through a pain-free range and keep every repetition controlled.",
};

export function getExerciseDemonstration(name: string): Demonstration {
  return demonstrations.find(({ match }) => match.test(name))?.value ?? fallback;
}

export function ExerciseDemo({ name }: { name: string }) {
  const demonstration = getExerciseDemonstration(name);

  return (
    <figure className="relative aspect-[4/3] min-h-40 overflow-hidden bg-surface sm:aspect-auto sm:h-full sm:min-h-44">
      <img
        src={demonstration.image}
        alt={`${demonstration.label} demonstration for ${name}, showing the start and finish positions`}
        width={1024}
        height={768}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover grayscale"
      />
      <figcaption className="absolute inset-x-0 bottom-0 bg-background/90 px-3 py-2 text-[0.65rem] font-semibold uppercase text-foreground backdrop-blur-sm">
        Start position <span aria-hidden="true">→</span> finish position
      </figcaption>
    </figure>
  );
}
