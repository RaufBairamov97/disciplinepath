/** Check-ins are three taps for people and a 1 to 10 score in the database. */
export const RATINGS = [
  { label: "Low", score: 3 },
  { label: "OK", score: 6 },
  { label: "High", score: 9 },
] as const;

export const ratingLabel = (score: number) => (score <= 4 ? "Low" : score <= 7 ? "OK" : "High");
