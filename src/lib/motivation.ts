export const DP_TOKENS = ["DP", "DISC", "DISCIP", "SD"] as const;

export const DISCIPLINE_EXPANSIONS = [
  "D — Decide once, so you don't negotiate daily.",
  "I — Intent beats motivation. Show up anyway.",
  "S — Structure your day before it structures you.",
  "C — Consistency compounds. Boring is the plan.",
  "I — Ignore the noise. Follow the numbers.",
  "P — Push the last rep. That's the one that pays.",
  "L — Log it. Untracked is untrained.",
  "I — Improve 1%. Every single session.",
  "N — No zero days. Ever.",
  "E — Earn the rest. Then take all of it.",
];

export const DO_IT_BANNERS = [
  { tag: "DO IT", line: "Stop reading. Start the first set." },
  { tag: "DO IT", line: "The plan doesn't work until you do." },
  { tag: "ACT", line: "A — Assess. C — Commit. T — Train." },
  { tag: "ACT", line: "Action first. Feelings follow." },
  { tag: "DO IT", line: "You already know what today needs." },
  { tag: "ACT", line: "One decision away from on-track." },
];

export const MOTIVATION_LINES = [
  "Discipline is the only supplement that never runs out.",
  "You don't need more hype. You need one more honest rep.",
  "Track it, or it didn't happen.",
  "Rest is part of the work — earn it, then take it.",
  "The scale is data, not a verdict.",
  "Show up on the day you least want to. That's the whole game.",
  "Small, repeated, unglamorous. That's how bodies change.",
  "Your goal doesn't care how you feel at 6am.",
];

export function rotate<T>(list: readonly T[], seed: number): T {
  return list[Math.abs(Math.floor(seed)) % list.length] as T;
}

export function tokenForIndex(i: number) {
  return DP_TOKENS[Math.abs(i) % DP_TOKENS.length] as string;
}
