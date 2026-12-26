/** A saved set of health answers, as the database keeps it. */
import type { Onboarding } from "./dp-types";

export type AssessmentRow = {
  goal: string;
  sport: string;
  age: number;
  weight: number;
  height: number;
  activity_level: string;
  sleep_hours: number;
  body_type: string;
  injuries: string;
  joint_issues: string[];
  fractures: string;
  asthma: string;
  medication: string;
  other_conditions: string;
  updated_at?: string;
};

export function toOnboarding(r: AssessmentRow): Onboarding {
  return {
    goal: r.goal,
    sport: r.sport,
    age: Number(r.age),
    weight: Number(r.weight),
    height: Number(r.height),
    activityLevel: r.activity_level,
    sleepHours: Number(r.sleep_hours),
    bodyType: r.body_type,
    injuries: r.injuries ?? "",
    jointIssues: r.joint_issues ?? [],
    fractures: r.fractures ?? "",
    asthma: r.asthma ?? "",
    medication: r.medication ?? "",
    otherConditions: r.other_conditions ?? "",
    completedAt: r.updated_at ?? new Date().toISOString(),
  };
}

export const ASSESSMENT_COLUMNS =
  "goal, sport, age, weight, height, activity_level, sleep_hours, body_type, injuries, joint_issues, fractures, asthma, medication, other_conditions, updated_at";
