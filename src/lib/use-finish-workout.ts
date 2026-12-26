import { useDP } from "./dp-store";
import { dateInWeek, isDone } from "./training-week";
import { useStreak } from "./use-streak";

/** Marks a workout of this week as done and counts it for the days in a row. */
export function useFinishWorkout() {
  const { state, update } = useDP();
  const { recordActivity, isRecording } = useStreak();

  const finish = async (day: string) => {
    if (isDone(state.client.completedWorkouts, day)) return null;
    const result = await recordActivity("workout");
    const date = dateInWeek(day);
    update((c) => ({
      ...c,
      completedWorkouts: [...c.completedWorkouts.filter((d) => d !== date), date],
    }));
    return result;
  };
  return { finish, isSaving: isRecording };
}
