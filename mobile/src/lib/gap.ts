/** The sentence with the word replaced by a gap, or null if the word is not in it. (Same rule as the server.) */
export function gapSentence(sentence: string | null | undefined, word: string) {
  if (!sentence) return null;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^\\p{L}])${escaped}(?=$|[^\\p{L}])`, 'iu');
  return re.test(sentence) ? sentence.replace(re, (_m, lead: string) => `${lead}____`) : null;
}

export function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
