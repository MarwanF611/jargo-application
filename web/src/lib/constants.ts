export const LESSON_ICONS = ["book", "shield", "truck", "wrench", "users", "box", "broom", "clipboard", "alert", "heart"] as const;
export type LessonIcon = (typeof LESSON_ICONS)[number];
