import basketball from "@/assets/opening/basketball.jpg";
import football from "@/assets/opening/football.jpg";
import running from "@/assets/opening/running.jpg";
import soccer from "@/assets/opening/soccer.jpg";
import squat from "@/assets/opening/squat.jpg";
import swimming from "@/assets/opening/swimming.jpg";
import tennis from "@/assets/opening/tennis.jpg";
import type { SPORTS } from "@/lib/join-choice";

export const SPORT_PHOTOS: Record<(typeof SPORTS)[number], string> = {
  Tennis: tennis,
  Football: football,
  Basketball: basketball,
  Soccer: soccer,
  Swimming: swimming,
  Running: running,
};

/** The photo for a client's sport. Goals and other sports get the gym photo. */
export const photoFor = (sport: string | undefined) =>
  Object.entries(SPORT_PHOTOS).find(([name]) => name === sport)?.[1] ?? squat;
