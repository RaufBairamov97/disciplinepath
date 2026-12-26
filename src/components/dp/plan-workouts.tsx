/** Where a coach changes one client's workouts, week by week or for every week. */
import * as React from "react";
import { toast } from "sonner";
import { EditDialog, EditRow, move, SaveBar, UndoAll } from "@/components/dp/plan-parts";
import { Choice, MAIN_BUTTON, PlainField, SOFT_BUTTON, Stepper } from "@/components/dp/plain";
import {
  daysToEdit,
  jointWarning,
  MAX_EXERCISES,
  saveWeek,
  weekStart,
  workoutDaysSchema,
  workoutsInWeek,
  type CoachDay,
  type CoachExercise,
  type CoachWorkouts,
} from "@/lib/coach-plan";
import type { Onboarding } from "@/lib/dp-types";
import { estimateMinutes } from "@/lib/dp-workouts";
import { EXERCISE_NAMES, showExercises } from "@/lib/exercise-guide";
import { DAY_NAMES, DAYS } from "@/lib/training-week";
import { useSaveClientPlan } from "@/lib/use-coach-plan";
import { dateLocale } from "@/lib/i18n";

const WEEKS = [0, 1, 2, 3];

function weekName(weeksAhead: number) {
  if (weeksAhead === 0) return "This week";
  if (weeksAhead === 1) return "Next week";
  const [year, month, day] = weekStart(weeksAhead).split("-").map(Number);
  return new Date(year!, month! - 1, day).toLocaleDateString(dateLocale(), {
    month: "short",
    day: "numeric",
  });
}

export function PlanWorkouts({
  clientId,
  clientName,
  onboarding,
  saved,
}: {
  clientId: string;
  clientName: string;
  onboarding: Onboarding;
  saved: CoachWorkouts;
}) {
  const [week, setWeek] = React.useState(0);
  const [drafts, setDrafts] = React.useState<Record<number, CoachDay[]>>({});
  const [picked, setPicked] = React.useState<string | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [editing, setEditing] = React.useState<number | "new" | null>(null);
  const save = useSaveClientPlan(clientId);

  const days = drafts[week] ?? daysToEdit(saved, onboarding, week);
  const changed = drafts[week] !== undefined;
  const { byCoach } = workoutsInWeek(saved, onboarding, week);
  const day = days.find((d) => d.day === picked) ?? days[0];
  const free = DAYS.filter((name) => !days.some((d) => d.day === name));

  const setDays = (next: CoachDay[]) =>
    setDrafts((all) => ({
      ...all,
      [week]: [...next].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day)),
    }));
  const setDay = (patch: Partial<CoachDay>) =>
    day && setDays(days.map((d) => (d.day === day.day ? { ...d, ...patch } : d)));

  const checked = workoutDaysSchema.safeParse(days);
  const empty = days.find((d) => d.exercises.length === 0);

  const store = async (every: boolean) => {
    if (!checked.success) return;
    try {
      await save.mutateAsync({
        workouts: every ? { every: checked.data } : saveWeek(saved, weekStart(week), checked.data),
      });
      setDrafts((all) => {
        if (every) return {};
        const { [week]: _saved, ...others } = all;
        return others;
      });
      toast.success(every ? "Saved for every week." : `Saved for ${weekName(week).toLowerCase()}.`);
    } catch {
      toast.error("It was not saved. Please try again.");
    }
  };

  const undo = async () => {
    try {
      await save.mutateAsync({ workouts: {} });
      setDrafts({});
      toast.success("The app's workouts are back.");
    } catch {
      toast.error("It was not saved. Please try again.");
    }
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Week">
        {WEEKS.map((ahead) => (
          <Choice key={ahead} active={ahead === week} onClick={() => setWeek(ahead)}>
            {weekName(ahead)}
            {drafts[ahead] ? " *" : ""}
          </Choice>
        ))}
      </div>
      <p className="mt-3 text-muted-foreground">
        {changed ? "Not saved yet." : byCoach ? "Changed by you." : "Made by the app."}
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Day">
        {days.map((d) => (
          <Choice
            key={d.day}
            active={!adding && d.day === day?.day}
            className="min-w-16"
            onClick={() => {
              setPicked(d.day);
              setAdding(false);
            }}
          >
            {d.day}
          </Choice>
        ))}
        {free.length > 0 && (
          <Choice active={adding} onClick={() => setAdding((on) => !on)}>
            Add a day
          </Choice>
        )}
      </div>

      {adding ? (
        <div className="mt-4 rounded-3xl bg-muted p-4">
          <p className="mb-2 font-semibold">Which day?</p>
          <div className="flex flex-wrap gap-2">
            {free.map((name) => (
              <Choice
                key={name}
                active={false}
                className="min-w-16 bg-background"
                onClick={() => {
                  setDays([...days, { day: name, title: "Workout", exercises: [] }]);
                  setPicked(name);
                  setAdding(false);
                }}
              >
                {name}
              </Choice>
            ))}
          </div>
        </div>
      ) : day ? (
        <div className="mt-5">
          <PlainField
            id="workout-name"
            label="Name of the workout"
            maxLength={60}
            value={day.title}
            onChange={(e) => setDay({ title: e.target.value })}
          />
          <p className="mt-3 text-muted-foreground">
            {day.exercises.length > 0
              ? `About ${estimateMinutes(day.exercises)} min`
              : "No exercises yet."}
          </p>
          <ul className="mt-1">
            {day.exercises.map((ex, i) => {
              const [shown] = showExercises([ex]);
              return (
                <EditRow
                  key={`${day.day}-${i}`}
                  name={ex.name}
                  detail={`${shown!.amount}${ex.rest > 0 ? `, rest ${ex.rest} sec` : ""}`}
                  warning={jointWarning(ex.name, onboarding.jointIssues)}
                  onOpen={() => setEditing(i)}
                  onUp={i > 0 ? () => setDay({ exercises: move(day.exercises, i, -1) }) : undefined}
                  onDown={
                    i < day.exercises.length - 1
                      ? () => setDay({ exercises: move(day.exercises, i, 1) })
                      : undefined
                  }
                  onRemove={() => setDay({ exercises: day.exercises.filter((_, j) => j !== i) })}
                />
              );
            })}
          </ul>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              className={SOFT_BUTTON}
              disabled={day.exercises.length >= MAX_EXERCISES}
              onClick={() => setEditing("new")}
            >
              Add an exercise
            </button>
            <button
              type="button"
              className={SOFT_BUTTON}
              onClick={() => setDays(days.filter((d) => d.day !== day.day))}
            >
              Remove {DAY_NAMES[day.day]}
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-lg">No workouts. {clientName} has this week off.</p>
      )}

      <SaveBar show={changed}>
        {changed && !checked.success && (
          <p role="alert" className="font-semibold">
            {empty
              ? `Add an exercise to ${DAY_NAMES[empty.day]}, or remove the day.`
              : "Every workout needs a name."}
          </p>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            className={MAIN_BUTTON}
            disabled={!changed || !checked.success || save.isPending}
            onClick={() => void store(false)}
          >
            {save.isPending ? "Saving…" : `Save ${weekName(week).toLowerCase()} only`}
          </button>
          <button
            type="button"
            className={`${SOFT_BUTTON} min-h-16`}
            disabled={!checked.success || days.length === 0 || save.isPending}
            onClick={() => void store(true)}
          >
            Use this for every week
          </button>
        </div>
      </SaveBar>
      {(saved.every || saved.weeks) && (
        <UndoAll
          what="workouts"
          clientName={clientName}
          disabled={save.isPending}
          onConfirm={() => void undo()}
        />
      )}

      {editing !== null && day && (
        <ExerciseDialog
          exercise={editing === "new" ? null : (day.exercises[editing] ?? null)}
          joints={onboarding.jointIssues}
          onClose={() => setEditing(null)}
          onSave={(ex) => {
            setDay({
              exercises:
                editing === "new"
                  ? [...day.exercises, ex]
                  : day.exercises.map((old, i) => (i === editing ? ex : old)),
            });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function ExerciseDialog({
  exercise,
  joints,
  onSave,
  onClose,
}: {
  exercise: CoachExercise | null;
  joints: string[];
  onSave: (exercise: CoachExercise) => void;
  onClose: () => void;
}) {
  const [name, setName] = React.useState(exercise?.name ?? "");
  const [sets, setSets] = React.useState(String(exercise?.sets ?? 3));
  const [reps, setReps] = React.useState(exercise?.reps ?? "10");
  const [rest, setRest] = React.useState(String(exercise?.rest ?? 60));
  const [note, setNote] = React.useState(exercise?.note ?? "");

  const setsNumber = Math.round(Number(sets));
  const restNumber = Math.round(Number(rest));
  const problem =
    sets && (setsNumber < 1 || setsNumber > 20)
      ? "Sets go from 1 to 20."
      : restNumber > 900
        ? "Rest can be 900 seconds at most."
        : null;
  const warning = name.trim() ? jointWarning(name, joints) : null;

  return (
    <EditDialog
      title={exercise ? "Change the exercise" : "Add an exercise"}
      description="Pick one from the list, or type your own."
      problem={problem ?? (warning && `Bad joints: ${joints.join(", ")}. ${warning}`)}
      canSave={Boolean(name.trim() && reps.trim() && sets && !problem)}
      onClose={onClose}
      onSave={() =>
        onSave({
          name: name.trim(),
          sets: setsNumber,
          reps: reps.trim(),
          rest: restNumber,
          ...(note.trim() && { note: note.trim() }),
        })
      }
    >
      <PlainField
        id="exercise-name"
        label="Exercise"
        list="exercise-names"
        autoComplete="off"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <datalist id="exercise-names">
        {EXERCISE_NAMES.map((known) => (
          <option key={known} value={known} />
        ))}
      </datalist>
      <Stepper id="exercise-sets" label="Sets" value={sets} onChange={setSets} start={3} />
      <PlainField
        id="exercise-reps"
        label="Reps or time"
        placeholder="10, or 30 sec"
        maxLength={40}
        value={reps}
        onChange={(e) => setReps(e.target.value)}
      />
      <Stepper
        id="exercise-rest"
        label="Rest in seconds"
        value={rest}
        onChange={setRest}
        start={60}
        step={15}
      />
      <PlainField
        id="exercise-note"
        label="Note for them (optional)"
        maxLength={200}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </EditDialog>
  );
}
