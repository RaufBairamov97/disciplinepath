/**
 * Builds a daily meal plan from the client's calculated macro targets.
 * Each meal gets a share of the day; portions of a protein, carb and fat
 * source are solved so the meal lands close to its share. Templates rotate
 * by weekday and are filtered by goal for variety.
 */
import { readAllergies, type Allergies } from "./allergies";
import { dietOf, mealsPerDay } from "./fuel";
import type { MacroTargets, Onboarding } from "./dp-types";

type Food = { name: string; p: number; c: number; f: number; unit?: "g" | "ml" }; // per 100g

const F = {
  eggs: { name: "Whole eggs", p: 13, c: 1, f: 10 },
  whites: { name: "Egg whites", p: 11, c: 1, f: 0, unit: "ml" },
  greek: { name: "Greek yogurt 0%", p: 10, c: 4, f: 0 },
  whey: { name: "Whey protein", p: 80, c: 8, f: 5 },
  chicken: { name: "Chicken breast", p: 31, c: 0, f: 3.6 },
  turkey: { name: "Lean turkey mince", p: 27, c: 0, f: 5 },
  beef: { name: "Lean beef 5%", p: 26, c: 0, f: 5 },
  salmon: { name: "Salmon", p: 22, c: 0, f: 13 },
  cod: { name: "White fish", p: 20, c: 0, f: 1 },
  tofu: { name: "Firm tofu", p: 15, c: 2, f: 8 },
  cottage: { name: "Cottage cheese", p: 12, c: 3, f: 4 },
  oats: { name: "Oats", p: 13, c: 60, f: 7 },
  rice: { name: "Cooked rice", p: 2.7, c: 28, f: 0.3 },
  potato: { name: "Potatoes", p: 2, c: 17, f: 0.1 },
  sweetPotato: { name: "Sweet potato", p: 1.6, c: 20, f: 0.1 },
  pasta: { name: "Cooked pasta", p: 5, c: 31, f: 1 },
  bread: { name: "Wholegrain bread", p: 10, c: 43, f: 3 },
  quinoa: { name: "Cooked quinoa", p: 4.4, c: 21, f: 1.9 },
  banana: { name: "Banana", p: 1, c: 23, f: 0.3 },
  berries: { name: "Mixed berries", p: 1, c: 12, f: 0.3 },
  wrap: { name: "Wholegrain wrap", p: 9, c: 48, f: 7 },
  pb: { name: "Peanut butter", p: 25, c: 20, f: 50 },
  olive: { name: "Olive oil", p: 0, c: 0, f: 100, unit: "ml" },
  avocado: { name: "Avocado", p: 2, c: 9, f: 15 },
  almonds: { name: "Almonds", p: 21, c: 22, f: 50 },
  chickpeas: { name: "Chickpeas (drained)", p: 8.9, c: 27, f: 2.6 },
  lentils: { name: "Cooked lentils", p: 9, c: 20, f: 0.4 },
} satisfies Record<string, Food>;

type Extra = { name: string; qty: number; unit: string };
type Template = { title: string; protein: Food; carb: Food; fat: Food; extras: Extra[]; steps: string[] };
const x = (name: string, qty: number, unit: string): Extra => ({ name, qty, unit });

const BREAKFAST: Template[] = [
  { title: "Protein oats", protein: F.whey, carb: F.oats, fat: F.pb,
    extras: [x("Milk or water", 200, "ml"), x("Blueberries", 60, "g"), x("Cinnamon", 1, "tsp")],
    steps: ["Simmer oats in the milk/water for 4–5 min, stirring.", "Off the heat, stir in the whey until smooth.", "Top with blueberries, peanut butter and cinnamon."] },
  { title: "Eggs on toast", protein: F.whites, carb: F.bread, fat: F.eggs,
    extras: [x("Baby spinach", 40, "g"), x("Cherry tomatoes", 80, "g"), x("Salt & pepper", 1, "pinch")],
    steps: ["Toast the bread.", "Whisk eggs and egg whites with salt and pepper.", "Wilt spinach in a non-stick pan, add eggs and scramble on low heat.", "Serve on toast with halved tomatoes."] },
  { title: "Yogurt bowl", protein: F.greek, carb: F.berries, fat: F.almonds,
    extras: [x("Honey", 1, "tsp"), x("Chia seeds", 1, "tbsp")],
    steps: ["Spoon yogurt into a bowl.", "Top with berries, chopped almonds and chia.", "Drizzle with honey."] },
  { title: "Breakfast wrap", protein: F.eggs, carb: F.wrap, fat: F.avocado,
    extras: [x("Bell pepper", 60, "g"), x("Red onion", 30, "g"), x("Salsa", 2, "tbsp")],
    steps: ["Sauté diced pepper and onion 3 min.", "Add beaten eggs and scramble.", "Warm the wrap, fill with eggs, sliced avocado and salsa, then roll."] },
  { title: "Turkey sweet potato hash", protein: F.turkey, carb: F.sweetPotato, fat: F.olive,
    extras: [x("Zucchini", 80, "g"), x("Baby spinach", 40, "g"), x("Salt", 1, "pinch")],
    steps: ["Dice the sweet potato small and fry in the oil 10–12 min.", "Add turkey and brown for 6–8 min.", "Add diced zucchini for 3 min, then stir in the spinach and salt."] },
  { title: "Tofu scramble", protein: F.tofu, carb: F.potato, fat: F.avocado,
    extras: [x("Baby spinach", 40, "g"), x("Cherry tomatoes", 80, "g"), x("Salt", 1, "pinch")],
    steps: ["Boil the diced potatoes 10 min, then drain.", "Crumble the tofu and fry in a non-stick pan 5 min.", "Add potatoes, spinach, tomatoes and salt for 2 min. Top with avocado."] },
  { title: "Chickpea hash", protein: F.chickpeas, carb: F.sweetPotato, fat: F.olive,
    extras: [x("Zucchini", 80, "g"), x("Baby spinach", 40, "g"), x("Salt", 1, "pinch")],
    steps: ["Dice the sweet potato small and fry in the oil 10–12 min.", "Add chickpeas and diced zucchini for 5 min.", "Stir in the spinach and salt."] },
  { title: "Oat pancakes", protein: F.whites, carb: F.oats, fat: F.eggs,
    extras: [x("Blueberries", 60, "g"), x("Cinnamon", 1, "tsp")],
    steps: ["Blend the oats, eggs, egg whites and cinnamon.", "Fry small pancakes in a non-stick pan, 2 min per side.", "Top with the blueberries."] },
  { title: "Cottage cheese toast", protein: F.cottage, carb: F.bread, fat: F.avocado,
    extras: [x("Cherry tomatoes", 80, "g"), x("Salt & pepper", 1, "pinch")],
    steps: ["Toast the bread.", "Spread the avocado, then the cottage cheese.", "Top with halved tomatoes, salt and pepper."] },
  { title: "Overnight oats", protein: F.greek, carb: F.oats, fat: F.almonds,
    extras: [x("Blueberries", 60, "g"), x("Honey", 1, "tsp")],
    steps: ["Mix the oats and yogurt with a splash of water.", "Leave in the fridge overnight.", "Top with blueberries, almonds and honey."] },
  { title: "Egg & potato skillet", protein: F.eggs, carb: F.potato, fat: F.olive,
    extras: [x("Bell pepper", 60, "g"), x("Onion", 30, "g"), x("Salt & pepper", 1, "pinch")],
    steps: ["Fry the diced potatoes in the oil for 12 min.", "Add the pepper and onion for 4 min.", "Crack in the eggs, cover and cook until set."] },
  { title: "Beef & potato hash", protein: F.beef, carb: F.potato, fat: F.olive,
    extras: [x("Onion", 40, "g"), x("Bell pepper", 60, "g"), x("Salt", 1, "pinch")],
    steps: ["Fry the diced potatoes in the oil for 12 min.", "Add the beef, onion and pepper.", "Cook for 7 min until the beef is browned."] },
  { title: "Lentil & potato hash", protein: F.lentils, carb: F.potato, fat: F.olive,
    extras: [x("Onion", 40, "g"), x("Baby spinach", 40, "g"), x("Salt", 1, "pinch")],
    steps: ["Fry the diced potatoes in the oil for 12 min.", "Add the onion for 4 min.", "Stir in the lentils and spinach until warm."] },
];
const LUNCH: Template[] = [
  { title: "Chicken rice bowl", protein: F.chicken, carb: F.rice, fat: F.olive,
    extras: [x("Mixed salad leaves", 60, "g"), x("Cucumber", 80, "g"), x("Lemon", 0.5, "pc"), x("Garlic", 1, "clove"), x("Paprika", 1, "tsp")],
    steps: ["Season chicken with paprika, crushed garlic, salt and half the oil.", "Pan-fry 5–6 min per side until 165°F inside; rest and slice.", "Serve over rice with leaves and cucumber, dressed with lemon and the rest of the oil."] },
  { title: "Turkey quinoa bowl", protein: F.turkey, carb: F.quinoa, fat: F.avocado,
    extras: [x("Cherry tomatoes", 80, "g"), x("Cucumber", 80, "g"), x("Cumin", 1, "tsp"), x("Lime", 0.5, "pc")],
    steps: ["Brown turkey mince with cumin, salt and pepper, 6–8 min.", "Layer quinoa, turkey, tomatoes and cucumber.", "Top with sliced avocado and a squeeze of lime."] },
  { title: "Chicken pasta", protein: F.chicken, carb: F.pasta, fat: F.olive,
    extras: [x("Broccoli", 120, "g"), x("Garlic", 2, "clove"), x("Chilli flakes", 1, "pinch"), x("Parmesan", 10, "g")],
    steps: ["Cook pasta; add broccoli florets for the last 3 min, then drain.", "Fry diced chicken in the oil 6–7 min; add sliced garlic and chilli for 1 min.", "Toss with pasta and broccoli, finish with grated parmesan."] },
  { title: "Tofu stir-fry", protein: F.tofu, carb: F.rice, fat: F.olive,
    extras: [x("Stir-fry vegetables", 150, "g"), x("Soy sauce", 1, "tbsp"), x("Fresh ginger", 1, "tsp"), x("Garlic", 1, "clove")],
    steps: ["Press and cube tofu; fry in the oil until golden, 6–8 min.", "Add vegetables, grated ginger and garlic; stir-fry 3–4 min.", "Add soy sauce, toss and serve over rice."] },
  { title: "Lentil quinoa bowl", protein: F.lentils, carb: F.quinoa, fat: F.olive,
    extras: [x("Cucumber", 80, "g"), x("Zucchini", 80, "g"), x("Salt", 1, "pinch")],
    steps: ["Warm the lentils and quinoa.", "Add diced cucumber and grated zucchini.", "Dress with the oil and salt."] },
  { title: "Turkey wrap", protein: F.turkey, carb: F.wrap, fat: F.avocado,
    extras: [x("Mixed salad leaves", 40, "g"), x("Salsa", 2, "tbsp")],
    steps: ["Brown the turkey for 6 to 8 min.", "Warm the wrap.", "Fill with turkey, avocado, leaves and salsa, then roll."] },
  { title: "Salmon rice bowl", protein: F.salmon, carb: F.rice, fat: F.avocado,
    extras: [x("Cucumber", 80, "g"), x("Soy sauce", 1, "tbsp"), x("Lime", 0.5, "pc")],
    steps: ["Bake the salmon at 400°F for 12 to 15 min.", "Flake it over the rice.", "Add cucumber, avocado, soy sauce and lime."] },
  { title: "Beef burrito bowl", protein: F.beef, carb: F.rice, fat: F.avocado,
    extras: [x("Kidney beans (drained)", 60, "g"), x("Salsa", 2, "tbsp"), x("Lime", 0.5, "pc")],
    steps: ["Brown the beef for 6 to 8 min.", "Warm the beans.", "Serve over rice with salsa, avocado and lime."] },
  { title: "Chickpea salad bowl", protein: F.chickpeas, carb: F.quinoa, fat: F.olive,
    extras: [x("Cucumber", 80, "g"), x("Cherry tomatoes", 80, "g"), x("Lemon", 0.5, "pc")],
    steps: ["Mix the chickpeas and quinoa.", "Add the chopped cucumber and tomatoes.", "Dress with the oil and lemon."] },
  { title: "Chicken & potato salad", protein: F.chicken, carb: F.potato, fat: F.olive,
    extras: [x("Green beans", 100, "g"), x("Mixed salad leaves", 40, "g"), x("Lemon", 0.5, "pc")],
    steps: ["Boil the diced potatoes for 12 min. Add the beans for the last 4 min.", "Pan-fry the chicken 5–6 min per side until 165°F inside.", "Mix with the leaves, oil and lemon."] },
  { title: "Egg fried rice", protein: F.eggs, carb: F.rice, fat: F.olive,
    extras: [x("Stir-fry vegetables", 150, "g"), x("Soy sauce", 1, "tbsp")],
    steps: ["Fry the vegetables in the oil for 4 min.", "Push them aside and scramble the eggs.", "Add the rice and soy sauce and fry until hot."] },
];
const SNACK: Template[] = [
  { title: "Cottage cheese & fruit", protein: F.cottage, carb: F.banana, fat: F.almonds,
    extras: [x("Cinnamon", 1, "pinch")],
    steps: ["Slice banana over the cottage cheese.", "Top with chopped almonds and cinnamon."] },
  { title: "Shake & banana", protein: F.whey, carb: F.banana, fat: F.pb,
    extras: [x("Milk or water", 300, "ml"), x("Ice", 4, "cubes")],
    steps: ["Blend whey, banana, peanut butter, milk/water and ice for 30 seconds."] },
  { title: "Yogurt & berries", protein: F.greek, carb: F.berries, fat: F.almonds,
    extras: [x("Vanilla extract", 0.5, "tsp")],
    steps: ["Stir vanilla into yogurt.", "Top with berries and almonds."] },
  { title: "Turkey & rice cup", protein: F.turkey, carb: F.rice, fat: F.olive,
    extras: [x("Cucumber", 60, "g"), x("Salt", 1, "pinch")],
    steps: ["Brown the turkey in the oil, 6–8 min.", "Stir in the rice, diced cucumber and salt."] },
  { title: "Crispy chickpeas & fruit", protein: F.chickpeas, carb: F.banana, fat: F.olive,
    extras: [x("Salt", 1, "pinch")],
    steps: ["Toss the chickpeas in the oil and salt.", "Roast at 400°F for 25 min until crisp.", "Eat with the banana."] },
  { title: "Lentil & rice cup", protein: F.lentils, carb: F.rice, fat: F.olive,
    extras: [x("Cucumber", 60, "g"), x("Salt", 1, "pinch")],
    steps: ["Warm the lentils and rice.", "Stir in the oil, diced cucumber and salt."] },
  { title: "Eggs & toast", protein: F.eggs, carb: F.bread, fat: F.avocado,
    extras: [x("Salt & pepper", 1, "pinch")],
    steps: ["Boil the eggs for 8 min.", "Toast the bread and spread the avocado.", "Slice the eggs on top."] },
  { title: "Oat shake", protein: F.whey, carb: F.oats, fat: F.almonds,
    extras: [x("Milk or water", 300, "ml"), x("Ice", 4, "cubes")],
    steps: ["Blend everything for 45 seconds."] },
  { title: "Chicken & avocado cup", protein: F.chicken, carb: F.rice, fat: F.avocado,
    extras: [x("Lime", 0.5, "pc"), x("Salt", 1, "pinch")],
    steps: ["Pan-fry the chicken 5–6 min per side until 165°F inside.", "Dice it into the rice.", "Add avocado, lime and salt."] },
  { title: "Tofu & sweet potato bites", protein: F.tofu, carb: F.sweetPotato, fat: F.olive,
    extras: [x("Paprika", 1, "tsp"), x("Salt", 1, "pinch")],
    steps: ["Cube the tofu and sweet potato.", "Toss in the oil, paprika and salt.", "Roast at 400°F for 25 min."] },
  { title: "Cottage cheese & berries", protein: F.cottage, carb: F.berries, fat: F.almonds,
    extras: [x("Honey", 1, "tsp")],
    steps: ["Spoon the cottage cheese into a bowl.", "Top with berries, almonds and honey."] },
];
const DINNER: Template[] = [
  { title: "Salmon & potatoes", protein: F.salmon, carb: F.potato, fat: F.olive,
    extras: [x("Green beans", 150, "g"), x("Lemon", 0.5, "pc"), x("Dill", 1, "tsp"), x("Garlic", 1, "clove")],
    steps: ["Halve potatoes, toss in half the oil and roast at 400°F for 30 min.", "Add salmon with lemon slices and dill to the tray for the last 12–15 min.", "Steam beans 4–5 min; toss with remaining oil and crushed garlic."] },
  { title: "Beef & sweet potato", protein: F.beef, carb: F.sweetPotato, fat: F.olive,
    extras: [x("Zucchini", 120, "g"), x("Red onion", 60, "g"), x("Smoked paprika", 1, "tsp"), x("Rosemary", 1, "tsp")],
    steps: ["Cube sweet potato, zucchini and onion; toss with oil, paprika and rosemary; roast at 400°F for 25–30 min.", "Season beef and sear 3–4 min per side; rest 5 min and slice."] },
  { title: "White fish & rice", protein: F.cod, carb: F.rice, fat: F.avocado,
    extras: [x("Asparagus", 120, "g"), x("Lime", 0.5, "pc"), x("Garlic", 1, "clove"), x("Fresh coriander", 1, "tbsp")],
    steps: ["Season fish with garlic, salt and lime zest; bake at 400°F for 12 min.", "Griddle asparagus 4–5 min.", "Serve over rice with sliced avocado, coriander and lime juice."] },
  { title: "Turkey chilli", protein: F.turkey, carb: F.rice, fat: F.olive,
    extras: [x("Kidney beans (drained)", 80, "g"), x("Chopped tomatoes", 200, "g"), x("Bell pepper", 80, "g"), x("Onion", 60, "g"), x("Chilli powder", 1, "tsp"), x("Cumin", 1, "tsp")],
    steps: ["Soften diced onion and pepper in the oil, 5 min.", "Add turkey and brown, then spices for 1 min.", "Add tomatoes and beans; simmer 15 min. Serve over rice."] },
  { title: "Chicken & roast vegetables", protein: F.chicken, carb: F.sweetPotato, fat: F.olive,
    extras: [x("Zucchini", 120, "g"), x("Broccoli", 100, "g"), x("Rosemary", 1, "tsp")],
    steps: ["Dice the vegetables, toss with oil and rosemary, roast at 400°F for 25–30 min.", "Pan-fry the chicken 5–6 min per side until 165°F inside."] },
  { title: "Lentil stew", protein: F.lentils, carb: F.potato, fat: F.olive,
    extras: [x("Zucchini", 120, "g"), x("Baby spinach", 60, "g"), x("Rosemary", 1, "tsp")],
    steps: ["Dice the potatoes and simmer in water 12 min.", "Add lentils, diced zucchini, rosemary and oil for 8 min.", "Stir in the spinach."] },
  { title: "Tofu & broccoli", protein: F.tofu, carb: F.rice, fat: F.olive,
    extras: [x("Broccoli", 150, "g"), x("Garlic", 1, "clove"), x("Lemon", 0.5, "pc")],
    steps: ["Cube the tofu and fry in the oil until golden, 6–8 min.", "Add broccoli and garlic with a splash of water for 4 min.", "Serve over rice with lemon."] },
  { title: "Beef pasta", protein: F.beef, carb: F.pasta, fat: F.olive,
    extras: [x("Chopped tomatoes", 200, "g"), x("Onion", 60, "g"), x("Garlic", 1, "clove"), x("Parmesan", 10, "g")],
    steps: ["Fry the onion and garlic in the oil for 5 min.", "Add the beef and brown it.", "Add the tomatoes and simmer for 15 min.", "Serve over pasta with parmesan."] },
  { title: "Spiced chicken & rice", protein: F.chicken, carb: F.rice, fat: F.olive,
    extras: [x("Chopped tomatoes", 200, "g"), x("Onion", 60, "g"), x("Cumin", 1, "tsp"), x("Chilli powder", 1, "tsp")],
    steps: ["Fry the onion in the oil for 5 min.", "Add diced chicken and the spices for 6 min.", "Add the tomatoes and simmer for 12 min until the chicken is 165°F inside.", "Serve over rice."] },
  { title: "Salmon & quinoa", protein: F.salmon, carb: F.quinoa, fat: F.olive,
    extras: [x("Asparagus", 120, "g"), x("Lemon", 0.5, "pc"), x("Dill", 1, "tsp")],
    steps: ["Put the salmon and asparagus on a tray with the oil and dill.", "Bake at 400°F for 12 to 15 min.", "Serve over quinoa with lemon."] },
  { title: "Chickpea & tomato stew", protein: F.chickpeas, carb: F.rice, fat: F.olive,
    extras: [x("Chopped tomatoes", 200, "g"), x("Onion", 60, "g"), x("Baby spinach", 60, "g"), x("Cumin", 1, "tsp")],
    steps: ["Fry the onion in the oil for 5 min.", "Add cumin, chickpeas and tomatoes. Simmer for 12 min.", "Stir in the spinach and serve over rice."] },
  { title: "Turkey meatballs & pasta", protein: F.turkey, carb: F.pasta, fat: F.olive,
    extras: [x("Chopped tomatoes", 200, "g"), x("Zucchini", 100, "g"), x("Garlic", 1, "clove")],
    steps: ["Roll the turkey into small balls and brown them in the oil.", "Add garlic, diced zucchini and tomatoes.", "Simmer for 15 min until the turkey is 165°F inside. Serve over pasta."] },
  { title: "Fish tacos", protein: F.cod, carb: F.wrap, fat: F.avocado,
    extras: [x("Mixed salad leaves", 40, "g"), x("Salsa", 3, "tbsp"), x("Lime", 0.5, "pc")],
    steps: ["Bake the fish at 400°F for 12 min.", "Warm the wraps.", "Fill with flaked fish, leaves, avocado, salsa and lime."] },
  { title: "Beef stir-fry", protein: F.beef, carb: F.rice, fat: F.olive,
    extras: [x("Stir-fry vegetables", 200, "g"), x("Soy sauce", 1, "tbsp"), x("Garlic", 1, "clove")],
    steps: ["Fry sliced beef in the oil for 3 min and take it out.", "Fry the vegetables and garlic for 4 min.", "Add the beef and soy sauce. Serve over rice."] },
];

export type PlannedItem = { name: string; amount: string; qty: number; unit: string };
export const MEAL_SLOTS = ["Breakfast", "Lunch", "Snack", "Dinner"] as const;
export type PlannedMeal = {
  slot: (typeof MEAL_SLOTS)[number];
  title: string;
  /** Its place in the day. Only on meals the app made, which people can swap. */
  place?: number;
  steps: string[];
  items: PlannedItem[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

/** What each meal is of the day, by how many meals someone eats. */
const DAYS_OF_MEALS: Record<number, [slot: (typeof MEAL_SLOTS)[number], share: number][]> = {
  2: [["Lunch", 0.5], ["Dinner", 0.5]],
  3: [["Breakfast", 0.3], ["Lunch", 0.35], ["Dinner", 0.35]],
  4: [["Breakfast", 0.25], ["Lunch", 0.3], ["Snack", 0.15], ["Dinner", 0.3]],
  5: [["Breakfast", 0.25], ["Snack", 0.12], ["Lunch", 0.26], ["Snack", 0.12], ["Dinner", 0.25]],
};
const round5 = (n: number) => Math.max(0, Math.round(n / 5) * 5);

/**
 * Macros for countable extras (milk, beans, parmesan, honey, veg, …).
 * p/c/f are per 100g; `per` is how many grams one listed unit weighs
 * (1 for g/ml units, e.g. 7 for a tsp of honey). Spices, herbs, citrus,
 * garlic, ice and salt are negligible and intentionally omitted.
 */
const EXTRA_NUTRITION: Record<string, { p: number; c: number; f: number; per: number }> = {
  "Milk or water": { p: 3.4, c: 4.8, f: 1, per: 1 },
  Blueberries: { p: 0.7, c: 14.5, f: 0.3, per: 1 },
  Honey: { p: 0.3, c: 82, f: 0, per: 7 },
  "Chia seeds": { p: 16.5, c: 42, f: 31, per: 12 },
  Parmesan: { p: 38, c: 4, f: 29, per: 1 },
  "Kidney beans (drained)": { p: 9, c: 14, f: 0.5, per: 1 },
  "Chopped tomatoes": { p: 0.9, c: 3.9, f: 0.2, per: 1 },
  Salsa: { p: 1, c: 4, f: 0, per: 15 },
  "Stir-fry vegetables": { p: 2, c: 5, f: 0.3, per: 1 },
  "Green beans": { p: 1.8, c: 7, f: 0.1, per: 1 },
  "Baby spinach": { p: 2.9, c: 3.6, f: 0.4, per: 1 },
  "Cherry tomatoes": { p: 0.9, c: 3.9, f: 0.2, per: 1 },
  Cucumber: { p: 0.7, c: 3.6, f: 0.1, per: 1 },
  "Bell pepper": { p: 1, c: 4.6, f: 0.3, per: 1 },
  "Red onion": { p: 1.1, c: 9, f: 0.1, per: 1 },
  Onion: { p: 1.1, c: 9, f: 0.1, per: 1 },
  Zucchini: { p: 1.2, c: 3.1, f: 0.3, per: 1 },
  Asparagus: { p: 2.2, c: 3.9, f: 0.1, per: 1 },
  Broccoli: { p: 2.8, c: 6.6, f: 0.4, per: 1 },
  "Mixed salad leaves": { p: 1.5, c: 2, f: 0.2, per: 1 },
};

function extrasMacros(t: Template) {
  let p = 0, c = 0, f = 0;
  for (const e of t.extras) {
    const n = EXTRA_NUTRITION[e.name];
    if (!n) continue;
    const g = (e.qty * n.per) / 100;
    p += n.p * g;
    c += n.c * g;
    f += n.f * g;
  }
  return { p, c, f };
}

function solve(slot: PlannedMeal["slot"], share: number, t: Template, target: MacroTargets): PlannedMeal {
  const ex = extrasMacros(t);
  // Extras contribute real calories — solve the main portions for what remains.
  const P = Math.max(0, target.protein * share - ex.p);
  const C = Math.max(0, target.carbs * share - ex.c);
  const Fa = Math.max(0, target.fat * share - ex.f);

  // Protein portion first, then carbs net of protein-source carbs, then fat for the remainder.
  const pg = round5((P / t.protein.p) * 100);
  const cLeft = Math.max(0, C - (pg * t.protein.c) / 100);
  const cg = t.carb.c > 0 ? round5((cLeft / t.carb.c) * 100) : 0;
  const fLeft = Math.max(0, Fa - (pg * t.protein.f + cg * t.carb.f) / 100);
  const fg = round5((fLeft / t.fat.f) * 100);

  // Carb/fat sources also carry protein & fat — scale portions so the meal hits its calorie share.
  const raw: [Food, number][] = [
    [t.protein, pg],
    [t.carb, cg],
    [t.fat, fg],
  ];
  const rawKcal = raw.reduce((a, [f, g]) => a + ((f.p * 4 + f.c * 4 + f.f * 9) * g) / 100, 0);
  const exKcal = ex.p * 4 + ex.c * 4 + ex.f * 9;
  const scale = rawKcal > 0 ? Math.max(0, (target.kcal * share - exKcal) / rawKcal) : 1;
  const parts: [Food, number][] = raw.map(([f, g]) => [f, round5(g * scale)]);
  const sum = (k: "p" | "c" | "f") =>
    Math.round(parts.reduce((a, [food, g]) => a + (food[k] * g) / 100, 0));
  const protein = sum("p") + Math.round(ex.p);
  const carbs = sum("c") + Math.round(ex.c);
  const fat = sum("f") + Math.round(ex.f);

  const items: PlannedItem[] = parts
    .filter(([, g]) => g > 0)
    .map(([food, g]) => ({ name: food.name, amount: kitchenAmount(food.name, g, food.unit ?? "g"), qty: g, unit: food.unit ?? "g" }));
  for (const e of t.extras)
    items.push({ name: e.name, amount: e.unit === "pc" ? "1/2" : kitchenAmount(e.name, e.qty, e.unit), qty: e.qty, unit: e.unit });

  return {
    slot,
    title: t.title,
    steps: t.steps,
    items,
    protein,
    carbs,
    fat,
    kcal: protein * 4 + carbs * 4 + fat * 9,
  };
}

/** Foods people count instead of weigh: grams of one, and its name. */
const PIECES: Record<string, { grams: number; one: string; many: string }> = {
  "Whole eggs": { grams: 50, one: "egg", many: "eggs" },
  "Wholegrain bread": { grams: 40, one: "slice", many: "slices" },
  "Wholegrain wrap": { grams: 65, one: "wrap", many: "wraps" },
  Banana: { grams: 120, one: "banana", many: "bananas" },
  Avocado: { grams: 140, one: "avocado", many: "avocados" },
};
const GRAMS_PER_OZ = 28.35;
const half = (n: number) => Math.max(0.5, Math.round(n * 2) / 2);
const quarter = (n: number) => Math.max(0.25, Math.round(n * 4) / 4);

/** Grams and milliliters as an American kitchen measures them. */
export function kitchenAmount(name: string, qty: number, unit: string): string {
  const piece = PIECES[name];
  if (unit === "g" && piece) {
    const count = piece.one === "egg" ? Math.max(1, Math.round(qty / piece.grams)) : half(qty / piece.grams);
    return `${count} ${count <= 1 ? piece.one : piece.many}`;
  }
  if (unit === "g") return `${half(qty / GRAMS_PER_OZ)} oz`;
  if (unit === "ml") {
    if (qty < 12) return `${half(qty / 5)} tsp`;
    if (qty < 60) return `${half(qty / 15)} tbsp`;
    const cups = quarter(qty / 240);
    return `${cups} ${cups <= 1 ? "cup" : "cups"}`;
  }
  return `${qty} ${unit}`.trim();
}

/** The same for a whole shopping trip. */
export function shopAmount(name: string, qty: number, unit: string): string {
  if (unit === "g" && !PIECES[name] && qty >= 16 * GRAMS_PER_OZ)
    return `${Math.round((qty / 453.6) * 10) / 10} lb`;
  if (unit === "ml") return `${Math.max(1, Math.round(qty / 29.6))} fl oz`;
  if (unit === "g" && PIECES[name]) return kitchenAmount(name, Math.ceil(qty / PIECES[name].grams) * PIECES[name].grams, unit);
  return kitchenAmount(name, qty, unit);
}

/** Reads an amount a coach typed, in grams where that is possible, so lists add up. */
export function readAmount(name: string, amount: string): { qty: number; unit: string } {
  const parts = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(amount);
  if (!parts) return { qty: 1, unit: amount };
  const qty = Number(parts[1]);
  const unit = (parts[2] ?? "").toLowerCase();
  const piece = PIECES[name];
  if (piece && (unit === piece.one || unit === piece.many)) return { qty: qty * piece.grams, unit: "g" };
  const factor: Record<string, [number, string]> = {
    oz: [GRAMS_PER_OZ, "g"],
    lb: [453.6, "g"],
    cup: [240, "ml"],
    cups: [240, "ml"],
  };
  const [times, to] = factor[unit] ?? [1, parts[2] ?? ""];
  return { qty: qty * times, unit: to };
}

const TEMPLATES = { Breakfast: BREAKFAST, Lunch: LUNCH, Snack: SNACK, Dinner: DINNER };
const GRAINS = /oats|rice|pasta|bread|quinoa|wrap/i;
const ALL_MEALS = [...BREAKFAST, ...LUNCH, ...SNACK, ...DINNER];
const foodsIn = (t: Template) => [t.protein, t.carb, t.fat, ...t.extras].map((item) => item.name);
const ALL_FOODS = [...new Set(ALL_MEALS.flatMap(foodsIn))];

export const allergiesOf = (onboarding: Onboarding | null): Allergies =>
  readAllergies(onboarding?.otherConditions, ALL_FOODS);

const MEAT_OR_FISH = /chicken|turkey|beef|salmon|fish|meat|pork|bacon|\bham\b|sausage|steak|lamb|veal|duck|\bcod\b|tuna|trout|sardine|anchov|shrimp|prawn|crab|lobster/i;
const FROM_ANIMALS = /\beggs?\b|yogurt|whey|casein|cheese|parmesan|milk|honey|\bbutter\b|\bcream\b/i;

const breaksDiet = (diet: string | undefined, food: string) =>
  ((diet === "Vegetarian" || diet === "Vegan") && MEAT_OR_FISH.test(food)) ||
  (diet === "Vegan" && FROM_ANIMALS.test(food));

/** What is wrong with foods a coach typed. They can be any food, not only the app's. */
export function foodProblems(onboarding: Onboarding | null, foods: string[]) {
  const allergies = readAllergies(onboarding?.otherConditions, [...ALL_FOODS, ...foods]);
  const diet = dietOf(onboarding);
  return {
    allergic: foods.filter((food) => allergies.blocks(food)),
    notInDiet: foods.filter((food) => breaksDiet(diet, food)),
    diet,
  };
}

/** Every meal someone can have in a slot. Never with an allergy, or against their diet. */
function safeMeals(onboarding: Onboarding | null, slot: PlannedMeal["slot"]): Template[] {
  const allergies = allergiesOf(onboarding);
  if (allergies.unclear) return [];
  const diet = dietOf(onboarding);
  const fine = TEMPLATES[slot].filter((t) =>
    foodsIn(t).every((food) => !allergies.blocks(food) && !breaksDiet(diet, food)),
  );
  // Breads, pasta and grains make no sense in a low carb day. Kept if nothing else is left.
  const lowCarb = fine.filter((t) => !GRAINS.test(t.carb.name));
  return diet === "Low carb" && lowCarb.length > 0 ? lowCarb : fine;
}

/** Meals someone picked themselves: the day and place in the day, with the meal's name. */
export type MealChoices = Record<string, string>;
export const choiceKey = (dayIndex: number, place: number) => `${dayIndex}-${place}`;

/**
 * One day of meals. Foods the person is allergic to or does not eat are never
 * in it: a meal without a safe choice is left out.
 */
export function buildMealPlan(
  macros: MacroTargets,
  onboarding: Onboarding | null,
  dayIndex = new Date().getDay(),
  picked: MealChoices = {},
): PlannedMeal[] {
  return DAYS_OF_MEALS[mealsPerDay(onboarding)]!.flatMap(([slot, share], place) => {
    const list = safeMeals(onboarding, slot);
    const own = list.find((t) => t.title === picked[choiceKey(dayIndex, place)]);
    const meal = own ?? list[(dayIndex + place) % list.length];
    return meal ? [{ ...solve(slot, share, meal, macros), place }] : [];
  });
}

/** Everything that fits in one place of the day, in the right size. */
export function mealOptions(
  macros: MacroTargets,
  onboarding: Onboarding | null,
  place: number,
): PlannedMeal[] {
  const [slot, share] = DAYS_OF_MEALS[mealsPerDay(onboarding)]![place] ?? [];
  if (!slot || !share) return [];
  return safeMeals(onboarding, slot).map((t) => ({ ...solve(slot, share, t, macros), place }));
}

export type GroceryItem = { name: string; qty: number; unit: string };

/** Sums every ingredient across the given days into one shopping list. */
export function buildGroceryList(
  mealsOn: (day: number) => PlannedMeal[],
  days: number[] = [0, 1, 2, 3, 4, 5, 6],
): GroceryItem[] {
  const map = new Map<string, GroceryItem>();
  for (const d of days)
    for (const meal of mealsOn(d))
      for (const it of meal.items) {
        const key = `${it.name}|${it.unit}`;
        const cur = map.get(key);
        if (cur) cur.qty += it.qty;
        else map.set(key, { name: it.name, qty: it.qty, unit: it.unit });
      }
  return [...map.values()]
    .map((g) => ({ ...g, qty: Math.round(g.qty * 10) / 10 }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
