import { normalizeTerm } from "@/lib/images";
import type { LessonIcon } from "@/lib/constants";

/**
 * Ready-made courses per sector. A company picks the ones it wants when it
 * starts, and can put each one online or take it offline later. A picked
 * course becomes a normal lesson of that company, so it can still edit words.
 *
 * Each word has an English photo-search phrase, so pictures work without an AI key.
 */
type StandardCourse = {
  key: string;
  title: string;
  description: string;
  icon: LessonIcon;
  words: [dutch: string, imageQuery: string][];
};

export const STANDARD_COURSES: StandardCourse[] = [
  {
    key: "magazijn",
    title: "Magazijn",
    description: "Woorden voor het werk in het magazijn en de logistiek.",
    icon: "box",
    words: [
      ["heftruck", "forklift"],
      ["pallet", "wooden pallet"],
      ["palletwagen", "pallet jack"],
      ["stelling", "warehouse pallet racking"],
      ["laadperron", "loading dock"],
      ["doos", "cardboard box"],
      ["handscanner", "barcode scanner"],
      ["rolcontainer", "roll container"],
      ["tape", "packing tape"],
      ["vrachtwagen", "truck"],
      ["veiligheidsschoenen", "steel-toe boot"],
      ["fluohesje", "high-visibility clothing"],
    ],
  },
  {
    key: "schoonmaak",
    title: "Schoonmaak",
    description: "Woorden voor schoonmaakwerk in gebouwen en kantoren.",
    icon: "broom",
    words: [
      ["bezem", "broom"],
      ["dweil", "mop"],
      ["emmer", "bucket"],
      ["stofzuiger", "vacuum cleaner"],
      ["schoonmaakmiddel", "cleaning product bottle"],
      ["spons", "sponge"],
      ["microvezeldoek", "microfiber cloth"],
      ["vuilniszak", "garbage bag"],
      ["rubberen handschoenen", "rubber gloves"],
      ["schoonmaakkar", "janitorial cart"],
      ["waarschuwingsbord", "wet floor sign"],
      ["toiletborstel", "toilet brush"],
    ],
  },
  {
    key: "zorg",
    title: "Zorg",
    description: "Woorden voor de zorg, in het ziekenhuis of verpleeghuis.",
    icon: "heart",
    words: [
      ["rolstoel", "wheelchair"],
      ["ziekenhuisbed", "hospital bed"],
      ["rollator", "rollator"],
      ["tillift", "patient lift"],
      ["thermometer", "medical thermometer"],
      ["bloeddrukmeter", "sphygmomanometer"],
      ["medicijnen", "medication pills"],
      ["mondkapje", "surgical mask"],
      ["desinfectiemiddel", "hand sanitizer"],
      ["pleister", "adhesive bandage"],
      ["washandje", "washcloth"],
      ["alarmknop", "nurse call button"],
    ],
  },
  {
    key: "horeca",
    title: "Horeca",
    description: "Woorden voor de keuken, de bediening en het restaurant.",
    icon: "utensils",
    words: [
      ["keukenmes", "kitchen knife"],
      ["snijplank", "cutting board"],
      ["koekenpan", "frying pan"],
      ["oven", "kitchen oven"],
      ["koelkast", "refrigerator"],
      ["vaatwasser", "dishwasher"],
      ["dienblad", "serving tray"],
      ["bord", "dinner plate"],
      ["glas", "drinking glass"],
      ["schort", "apron"],
      ["haarnetje", "hairnet"],
      ["afvalbak", "trash can"],
    ],
  },
  {
    key: "bouw",
    title: "Bouw",
    description: "Woorden voor de bouwplaats en het werk met gereedschap.",
    icon: "hardhat",
    words: [
      ["helm", "hard hat"],
      ["steiger", "scaffolding"],
      ["ladder", "ladder"],
      ["kruiwagen", "wheelbarrow"],
      ["boormachine", "power drill"],
      ["hamer", "hammer"],
      ["baksteen", "brick"],
      ["cement", "cement bag"],
      ["betonmolen", "concrete mixer"],
      ["bouwkraan", "construction crane"],
      ["waterpas", "spirit level"],
      ["rolmaat", "tape measure"],
    ],
  },
  {
    key: "productie",
    title: "Productie",
    description: "Woorden voor het werk in de fabriek en aan de machine.",
    icon: "factory",
    words: [
      ["lopende band", "conveyor belt"],
      ["noodstop", "emergency stop button"],
      ["gehoorbescherming", "earmuffs hearing protection"],
      ["veiligheidsbril", "safety glasses"],
      ["stofmasker", "dust mask"],
      ["werkbank", "workbench"],
      ["moersleutel", "wrench"],
      ["schroevendraaier", "screwdriver"],
      ["schroef", "screw"],
      ["verpakking", "packaging"],
      ["lasapparaat", "welding machine"],
      ["prikklok", "time clock"],
    ],
  },
  {
    key: "veiligheid",
    title: "Veiligheid op de werkvloer",
    description: "De belangrijkste woorden om veilig te werken, voor elke sector.",
    icon: "shield",
    words: [
      ["helm", "hard hat"],
      ["veiligheidsschoenen", "steel-toe boot"],
      ["handschoenen", "work gloves"],
      ["fluohesje", "high-visibility clothing"],
      ["brandblusser", "fire extinguisher"],
      ["nooduitgang", "emergency exit sign"],
      ["verbandtrommel", "first aid kit"],
      ["pauze", "coffee break"],
    ],
  },
];

export const STANDARD_KEYS = STANDARD_COURSES.map((c) => c.key) as [string, ...string[]];

/** English photo-search phrases for every standard word (used when there's no AI key). */
export const STANDARD_IMAGE_QUERIES: Record<string, string> = Object.fromEntries(
  STANDARD_COURSES.flatMap((c) => c.words.map(([dutch, query]) => [normalizeTerm(dutch), query])),
);
