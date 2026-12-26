/** Common foods with their numbers, to log with one tap. */
export type QuickAddItem = {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export const QUICK_ADD_GROUPS: { label: string; items: QuickAddItem[] }[] = [
  {
    label: "Protein",
    items: [
      { name: "Chicken breast 200g", kcal: 330, protein: 62, carbs: 0, fat: 8 },
      { name: "Lean beef 5% 170g", kcal: 250, protein: 43, carbs: 0, fat: 9 },
      { name: "Turkey mince 93% 170g", kcal: 240, protein: 42, carbs: 0, fat: 8 },
      { name: "Salmon fillet 170g", kcal: 350, protein: 37, carbs: 0, fat: 22 },
      { name: "Tuna in water, 1 can", kcal: 110, protein: 25, carbs: 0, fat: 1 },
      { name: "White fish 200g (cod)", kcal: 190, protein: 41, carbs: 0, fat: 2 },
      { name: "Shrimp 170g", kcal: 170, protein: 36, carbs: 1, fat: 2 },
      { name: "Whole eggs ×3", kcal: 215, protein: 19, carbs: 1, fat: 15 },
      { name: "Egg whites 250ml", kcal: 130, protein: 26, carbs: 2, fat: 0 },
      { name: "Greek yogurt 0% 250g", kcal: 145, protein: 25, carbs: 9, fat: 1 },
      { name: "Cottage cheese 2% 200g", kcal: 180, protein: 26, carbs: 8, fat: 4 },
      { name: "Whey shake, 1 scoop", kcal: 120, protein: 25, carbs: 3, fat: 1 },
      { name: "Casein shake, 1 scoop", kcal: 120, protein: 24, carbs: 3, fat: 1 },
      { name: "Tofu, firm 200g", kcal: 180, protein: 20, carbs: 4, fat: 9 },
      { name: "Lentils, 1 cup cooked", kcal: 230, protein: 18, carbs: 40, fat: 1 },
      { name: "Protein bar", kcal: 210, protein: 20, carbs: 22, fat: 7 },
    ],
  },
  {
    label: "Carbs",
    items: [
      { name: "White rice, 1 cup cooked", kcal: 205, protein: 4, carbs: 45, fat: 0 },
      { name: "Oats, 80g dry", kcal: 300, protein: 10, carbs: 54, fat: 6 },
      { name: "Sweet potato 300g", kcal: 258, protein: 5, carbs: 60, fat: 0 },
      { name: "Pasta, 1 cup cooked", kcal: 220, protein: 8, carbs: 43, fat: 1 },
      { name: "Quinoa, 1 cup cooked", kcal: 222, protein: 8, carbs: 39, fat: 4 },
      { name: "Sourdough bread, 2 slices", kcal: 190, protein: 7, carbs: 36, fat: 1 },
      { name: "Bagel, plain", kcal: 260, protein: 10, carbs: 52, fat: 1 },
      { name: "Wrap, whole wheat", kcal: 170, protein: 5, carbs: 30, fat: 3 },
    ],
  },
  {
    label: "Fats",
    items: [
      { name: "Olive oil, 1 tbsp", kcal: 119, protein: 0, carbs: 0, fat: 14 },
      { name: "Avocado, half", kcal: 160, protein: 2, carbs: 8, fat: 15 },
      { name: "Almonds 30g", kcal: 172, protein: 6, carbs: 6, fat: 15 },
      { name: "Peanut butter, 2 tbsp", kcal: 190, protein: 8, carbs: 7, fat: 16 },
      { name: "Walnuts 30g", kcal: 196, protein: 5, carbs: 4, fat: 20 },
      { name: "Dark chocolate 20g", kcal: 110, protein: 1, carbs: 10, fat: 8 },
    ],
  },
  {
    label: "Fruit & veg",
    items: [
      { name: "Banana", kcal: 105, protein: 1, carbs: 27, fat: 0 },
      { name: "Apple", kcal: 95, protein: 0, carbs: 25, fat: 0 },
      { name: "Berries, 1 cup", kcal: 85, protein: 1, carbs: 21, fat: 1 },
      { name: "Orange", kcal: 62, protein: 1, carbs: 15, fat: 0 },
      { name: "Medjool dates ×3", kcal: 200, protein: 1, carbs: 54, fat: 0 },
      { name: "Mixed greens salad", kcal: 35, protein: 2, carbs: 6, fat: 0 },
      { name: "Broccoli, 1 cup", kcal: 55, protein: 4, carbs: 11, fat: 1 },
      { name: "Cucumber & tomato salad", kcal: 60, protein: 2, carbs: 12, fat: 1 },
    ],
  },
  {
    label: "Quick meals",
    items: [
      { name: "Chicken burrito bowl", kcal: 620, protein: 42, carbs: 68, fat: 18 },
      { name: "Tuna salad sandwich", kcal: 380, protein: 28, carbs: 38, fat: 12 },
      { name: "Steak & potatoes plate", kcal: 650, protein: 48, carbs: 45, fat: 28 },
      { name: "Protein oatmeal bowl", kcal: 450, protein: 32, carbs: 58, fat: 10 },
      { name: "Greek yogurt parfait", kcal: 350, protein: 28, carbs: 42, fat: 8 },
      { name: "Rice cakes ×2 + PB", kcal: 230, protein: 7, carbs: 26, fat: 11 },
    ],
  },
];
