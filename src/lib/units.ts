/** The database keeps kilos and centimeters. People see pounds and feet. */
const LB_PER_KG = 2.2046226218;

export const kgToLb = (kg: number) => Math.round(kg * LB_PER_KG * 10) / 10;

/** Two decimals, so pounds come back exactly as they were typed. */
export const lbToKg = (lb: number) => Math.round((lb / LB_PER_KG) * 100) / 100;

export const formatWeight = (kg: number) => `${kgToLb(kg)} lb`;

export const feetToCm = (feet: number, inches: number) =>
  Math.round((feet * 12 + inches) * 2.54 * 10) / 10;

export function formatHeight(cm: number) {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}
