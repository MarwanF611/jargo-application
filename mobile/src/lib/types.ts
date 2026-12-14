export type Stats = {
  wordsTotal: number;
  wordsLearned: number;
  wordsSeen: number;
  percent: number;
  streak: number;
  minutesThisWeek: number;
  practicedToday: boolean;
  week: { day: string; minutes: number }[];
};

export type LessonSummary = {
  id: string;
  title: string;
  description: string | null;
  icon: string;
  imageUrl: string | null;
  total: number;
  learned: number;
  percent: number;
};

export type Home = {
  worker: { name: string; language: string; jobTitle: string | null };
  company: string;
  stats: Stats;
  nextLessonId: string | null;
  lessons: LessonSummary[];
};

export type ExerciseKind =
  | 'learn'
  | 'pick_photo'
  | 'listen_sentence'
  | 'name_word'
  | 'translate'
  | 'cloze'
  | 'match'
  | 'spell'
  | 'speak';

/** Anything that can appear as a word or as a wrong answer. */
export type Item = {
  id: string;
  dutch: string;
  imageUrl: string | null;
  translation: { text: string; language: string } | null;
  exampleNl?: string | null;
  syllables?: string | null;
};

export type Word = Item & {
  term: string;
  level: number;
  seen: boolean;
  lastSeenAt: number | null;
};

export type ChoiceKind = 'pick_photo' | 'listen_sentence' | 'name_word' | 'translate' | 'cloze';

/** Multiple-choice steps: one right option among `optionIds`. */
export type ChoiceStep = {
  kind: ChoiceKind;
  wordId: string;
  optionIds: string[];
  /** translate only: show the translation and pick the Dutch word */
  reverse?: boolean;
  /** true on the second try of a missed question */
  retry?: boolean;
};

/** One step of a round. The server picks these from the worker's hidden rating. */
export type PlanStep =
  | { kind: 'learn'; wordId: string }
  | { kind: 'speak'; wordId: string; /** say just the word, or the whole example sentence */ target: 'word' | 'sentence' }
  | { kind: 'spell'; wordId: string; retry?: boolean }
  | { kind: 'match'; wordIds: string[] }
  | ChoiceStep;

export type LessonData = {
  lesson: { id: string; title: string; description: string | null; icon: string };
  words: Word[];
  extra: Item[];
  plan: PlanStep[];
  /** speechCheck: the server can listen to recordings. When false, workers rate their own speaking. */
  features?: { speechCheck: boolean };
};
