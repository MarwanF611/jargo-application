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

export type Word = {
  id: string;
  dutch: string;
  imageUrl: string | null;
  syllables: string | null;
  exampleNl: string | null;
  translation: { text: string; language: string } | null;
  level: number;
  seen: boolean;
};

export type LessonData = {
  lesson: { id: string; title: string; description: string | null; icon: string };
  words: Word[];
  extra: { id: string; dutch: string; imageUrl: string | null; translation: { text: string; language: string } | null }[];
};
