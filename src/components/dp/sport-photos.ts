import basketball from "@/assets/opening/basketball.jpg";
import football from "@/assets/opening/football.jpg";
import running from "@/assets/opening/running.jpg";
import soccer from "@/assets/opening/soccer.jpg";
import swimming from "@/assets/opening/swimming.jpg";
import tennis from "@/assets/opening/tennis.jpg";
import bench from "@/assets/workouts/bench.jpg";
import carry from "@/assets/workouts/carry.jpg";
import hinge from "@/assets/workouts/hinge.jpg";
import plank from "@/assets/workouts/plank.jpg";
import row from "@/assets/workouts/row.jpg";
import squat from "@/assets/workouts/squat.jpg";
import type { SPORTS } from "@/lib/join-choice";

export const SPORT_PHOTOS: Record<(typeof SPORTS)[number], string> = {
  Tennis: tennis,
  Football: football,
  Basketball: basketball,
  Soccer: soccer,
  Swimming: swimming,
  Running: running,
};

const bySport = (sport: string | undefined) =>
  Object.entries(SPORT_PHOTOS).find(([name]) => name === sport)?.[1];

/** Not used on the opening page, so home does not repeat it. First match wins. */
const WORKOUT_PHOTOS: [RegExp, string[]][] = [
  [/leg|lower/i, [squat, hinge]],
  [/push|upper/i, [bench, row]],
  [/pull/i, [row]],
  [/core|mobility/i, [plank]],
  [/conditioning|circuit|power|speed/i, [carry, hinge]],
  [/./, [row, hinge]],
];
const ALL = [squat, row, carry, hinge, bench, plank];

/** One photo per training day, never the same one twice in a week. */
export function photosForWeek(titles: string[], sport: string | undefined): string[] {
  const used = new Set<string>();
  return titles.map((title) => {
    const own = /sport/i.test(title) ? bySport(sport) : undefined;
    const fitting = WORKOUT_PHOTOS.find(([words]) => words.test(title))?.[1] ?? [];
    const photo = own ?? [...fitting, ...ALL].find((p) => !used.has(p)) ?? squat;
    used.add(photo);
    return photo;
  });
}

export const FIRST_PHOTO = carry;
