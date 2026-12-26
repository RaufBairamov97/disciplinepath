/**
 * Food allergies: what people can tap, and which foods to keep away from them.
 * Matching is wide on purpose. Leaving out a safe food is fine, showing an
 * unsafe one is not.
 */
export const ALLERGENS = [
  "Milk",
  "Eggs",
  "Peanuts",
  "Tree nuts",
  "Wheat",
  "Soy",
  "Fish",
  "Shellfish",
  "Sesame",
] as const;

type Allergen = (typeof ALLERGENS)[number];

/**
 * Words in a food name, or in what someone typed, that point to an allergen.
 * Breads and wraps often hold milk, soy and sesame. Nuts share factories.
 */
const WORDS: Record<Allergen, RegExp> = {
  Milk: /\bmilk|whey|casein|yogh?urt|cheese|parmesan|dairy|lactose|cream\b|\bbutter\b|ghee|chocolate|protein (bar|shake|oat)|bread|toast|sandwich|wrap|bagel|parfait/i,
  Eggs: /\beggs?\b|albumin|mayo|tuna salad|sandwich|protein bar/i,
  Peanuts:
    /peanut|groundnut|\bnuts?\b|\bPB\b|almond|walnut|cashew|pistachio|hazelnut|pecan|protein bar|chocolate|granola/i,
  "Tree nuts":
    /\bnuts?\b|almond|walnut|cashew|pistachio|hazelnut|pecan|macadamia|brazil|peanut|\bPB\b|protein bar|chocolate|granola/i,
  Wheat:
    /wheat|gluten|co?eliac|bread|toast|sandwich|wrap|pasta|noodle|\boats?\b|oatmeal|barley|\brye\b|bagel|cereal|granola|couscous|flour|soy sauce|protein bar|parfait/i,
  Soy: /\bsoya?\b|soybean|tofu|edamame|tempeh|miso|bread|toast|sandwich|wrap|bagel|protein bar|chocolate|whey|mayo/i,
  Fish: /\bfish|seafood|salmon|\bcod\b|tuna|trout|sardine|anchov|omega-3|\bEPA\b/i,
  Shellfish:
    /shellfish|seafood|shrimp|prawn|crab|lobster|clam|mussel|oyster|scallop|squid|glucosamine|omega-3|\bEPA\b/i,
  Sesame: /sesame|tahini|hummus|\bseeds?\b|chia|bread|toast|sandwich|wrap|bagel/i,
};

/** What is inside the mixed foods, so "tomato" also keeps salsa away. */
const INSIDE: [RegExp, string][] = [
  [/salsa/i, "tomato onion pepper chilli garlic lime coriander cilantro"],
  [
    /stir-fry vegetables/i,
    "carrot pepper broccoli corn onion mushroom bean sprout pea snap cabbage celery",
  ],
  [/salad|greens|leaves/i, "lettuce spinach rocket arugula tomato cucumber celery mustard"],
  [/berries|parfait/i, "strawberry strawberries raspberry raspberries blueberry blueberries fruit"],
  [/blueberries|banana|apple|orange|dates/i, "fruit"],
  [/lemon|lime|orange/i, "citrus fruit"],
  [/chicken|turkey/i, "poultry meat"],
  [/beef|steak/i, "red meat"],
  [/chickpea|lentil|kidney bean|green bean/i, "legume legumes beans pulses pea peas"],
  [/chilli|paprika|curry|bell pepper/i, "pepper peppers chili spice spices"],
  [/coriander/i, "cilantro"],
  [/potato|tomato|pepper|paprika/i, "nightshade nightshades"],
  [/avocado|banana/i, "latex"],
];

/**
 * French and Spanish words people may type, without accents, and what they mean.
 * Only the common ones: any other word stays unclear, and then no meal is suggested.
 */
const FOREIGN: [RegExp, string][] = [
  [
    /\blaits?\b|lactose|lactosa|laitier|leche|lacteo|fromage|queso|yaourt|\bnata\b|mantequilla/,
    "milk",
  ],
  [/\boeufs?\b|huevo/, "eggs"],
  [/arachide|cacahuete|cacahuate|\bmani(es)?\b/, "peanuts"],
  [
    /\bnoix\b|noisette|amande|pistache|cajou|fruits? a coque|nuez|nueces|almendra|avellana|anacardo|pistacho|frutos? secos?/,
    "tree nuts",
  ],
  [
    /\bbles?\b|trigo|\bpain\b|\bpan\b|farine|harina|\bpates\b|\borge\b|seigle|cebada|centeno|avoine|avena|celia/,
    "wheat",
  ],
  [/soja/, "soy"],
  [/poisson|pescado|saumon|\bthon\b|\batun\b|morue|cabillaud|bacalao/, "fish"],
  [
    /fruits? de mer|crustace|crevette|marisco|\bgambas?\b|camaron|langostin|moules?\b|mejillon|homard|langosta/,
    "shellfish",
  ],
  [/sesamo|ajonjoli/, "sesame"],
];
const plainLetters = (text: string) =>
  text
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** Adds the English word next to a French or Spanish one. */
const inEnglish = (text: string) => {
  const plain = plainLetters(text);
  const found = FOREIGN.filter(([word]) => word.test(plain)).map(([, english]) => english);
  return [plain === text.toLowerCase() ? text : `${text} ${plain}`, ...found].join(" ");
};

const everythingIn = (food: string) =>
  [food, ...INSIDE.filter(([name]) => name.test(food)).map(([, inside]) => inside)]
    .join(" ")
    .toLowerCase();

/** "Strawberries" and "strawberry" are the same thing. */
const root = (word: string) => word.toLowerCase().replace(/(ies|y|es|s)$/, "");

export type Allergies = {
  /** As they said it, for showing back. */
  names: string[];
  /** They have an allergy that the app cannot match to foods, or did not say which. */
  unclear: boolean;
  blocks: (food: string) => boolean;
};

const NONE: Allergies = { names: [], unclear: false, blocks: () => false };

/**
 * Reads the allergies line that the health questions write.
 * `foods` is every food the app can suggest. A typed word that matches none of
 * them and no known allergen is unclear, and then no meal should be suggested.
 */
export function readAllergies(notes: string | undefined, foods: readonly string[]): Allergies {
  const line = /^Allergies: (.+)$/m.exec(notes ?? "")?.[1];
  // Older answers only said "Allergies", without naming one.
  if (!line) return /Diet style: Allergies/.test(notes ?? "") ? { ...NONE, unclear: true } : NONE;

  const names = line
    .split(/,|;|\/|&|\+|\band\b/i)
    .map((name) => name.trim())
    .filter(Boolean);
  const checks = names.map((name): ((food: string) => boolean) | null => {
    const tapped = ALLERGENS.find((a) => a.toLowerCase() === name.toLowerCase());
    const groups = tapped ? [tapped] : ALLERGENS.filter((a) => WORDS[a].test(inEnglish(name)));
    const stem = root(name);
    const named = (food: string) =>
      !tapped &&
      stem.length > 2 &&
      everythingIn(food)
        .split(/[^a-z]+/)
        .map(root)
        .join(" ")
        .includes(
          stem
            .split(/[^a-z]+/)
            .map(root)
            .join(" "),
        );
    if (groups.length === 0 && !foods.some(named)) return null;
    return (food) => groups.some((a) => WORDS[a].test(inEnglish(food))) || named(food);
  });
  return {
    names,
    unclear: checks.includes(null),
    blocks: (food) => checks.some((check) => check?.(food)),
  };
}
