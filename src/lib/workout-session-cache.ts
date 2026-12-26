/**
 * Where someone is in a workout, kept on their device so a reload or a phone
 * call in the middle loses nothing.
 */
const KEY = "dp_workout_progress_v1";

export type WorkoutProgress = {
  userId: string;
  /** The date of the workout. Progress from another day is dropped. */
  date: string;
  exercise: number;
  setsDone: number;
  /** All sets finished in this workout. Nothing is recorded when it is 0. */
  totalSets: number;
  /** When the rest ends, in milliseconds. */
  restUntil: number | null;
};

export function loadProgress(userId: string, date: string): WorkoutProgress | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as WorkoutProgress | null;
    return saved?.userId === userId && saved.date === date ? saved : null;
  } catch {
    return null;
  }
}

export function saveProgress(progress: WorkoutProgress | null) {
  try {
    if (progress) localStorage.setItem(KEY, JSON.stringify(progress));
    else localStorage.removeItem(KEY);
  } catch {
    /* Storage is full or off: the workout still runs until a reload. */
  }
}
