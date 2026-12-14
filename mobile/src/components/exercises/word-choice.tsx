import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FitWord } from '@/components/fit-word';
import { Press, SpeakButton, T } from '@/components/ui';
import { C, F, shadow } from '@/constants/theme';
import { gapSentence } from '@/lib/gap';
import type { ChoiceStep, Item } from '@/lib/types';

import { Feedback, ex, useAutoSpeak, useChoice, type ExerciseProps } from './shared';

type Step = ChoiceStep;

/**
 * Pick the right word (or meaning) from a short list.
 *  name_word: a photo, "Wat is dit?"
 *  translate: a Dutch word, "Wat betekent dit?"  (or the other way round when reverse)
 *  cloze:     a sentence with a gap, "Welk woord past?"
 */
export function WordChoice({ step, item, onDone }: ExerciseProps<Step>) {
  const word = item(step.wordId);
  const options = step.optionIds.map(item);
  const reverse = step.kind === 'translate' && step.reverse;
  const showMeaning = step.kind === 'translate' && !reverse; // options are translations
  const gap = step.kind === 'cloze' ? gapSentence(word.exampleNl, word.dutch) : null;

  const { picked, correct, pick } = useChoice(word.id, showMeaning ? undefined : word.dutch);
  // For a translation question we say the Dutch word; for a gap sentence we stay silent (the sentence would give it away).
  useAutoSpeak(step.kind === 'translate' && !reverse ? word.dutch : null);

  const optionText = (o: Item) => (showMeaning ? o.translation?.text ?? '' : o.dutch);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ex.body}>
        {step.kind === 'name_word' && (
          <>
            <T variant="heading">Wat is dit?</T>
            <T variant="small" style={{ marginTop: 2 }}>
              Kies het juiste woord. Tik op 🔊 om te luisteren.
            </T>
            <View style={[styles.photoWrap, { marginTop: 16 }]}>
              {word.imageUrl ? (
                <Image source={word.imageUrl} style={styles.photo} contentFit="cover" />
              ) : (
                <View style={[styles.photo, { alignItems: 'center', justifyContent: 'center' }]}>
                  <Ionicons name="image-outline" size={44} color={C.muted} />
                </View>
              )}
            </View>
          </>
        )}

        {step.kind === 'translate' && (
          <>
            <T variant="heading">{reverse ? 'Welk Nederlands woord is dit?' : 'Wat betekent dit?'}</T>
            <View style={styles.promptCard}>
              {reverse ? (
                <T style={styles.promptText}>{word.translation?.text}</T>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <FitWord text={word.dutch} syllables={word.syllables} size={38} color={C.navy} style={{ letterSpacing: -0.6 }} />
                  </View>
                  <SpeakButton text={word.dutch} size={60} />
                </View>
              )}
            </View>
          </>
        )}

        {step.kind === 'cloze' && (
          <>
            <T variant="heading">Welk woord past?</T>
            <View style={styles.promptCard}>
              <T style={styles.sentence}>{picked ? word.exampleNl : gap}</T>
              {word.translation && <T variant="small" style={{ marginTop: 10 }}>{word.translation.text}</T>}
            </View>
          </>
        )}

        <View style={{ gap: 12, marginTop: 18 }}>
          {options.map((o) => {
            const isRight = !!picked && o.id === word.id;
            const isWrong = picked === o.id && o.id !== word.id;
            const text = optionText(o);
            return (
              <View key={o.id} style={styles.row}>
                {!showMeaning && <SpeakButton text={o.dutch} size={56} tone="soft" />}
                <Press
                  onPress={() => pick(o.id)}
                  disabled={Boolean(picked)}
                  accessibilityLabel={`Kies ${text}`}
                  style={[styles.choice, isRight && styles.right, isWrong && styles.wrong, picked && !isRight && !isWrong && { opacity: 0.45 }]}
                >
                  <View style={{ flex: 1 }}>
                    {showMeaning ? (
                      <T style={styles.meaning} numberOfLines={2}>
                        {text}
                      </T>
                    ) : (
                      <FitWord text={text} syllables={o.syllables} size={21} font={F.bodyBold} />
                    )}
                  </View>
                  {isRight && <Ionicons name="checkmark-circle" size={28} color={C.green} />}
                  {isWrong && <Ionicons name="close-circle" size={28} color={C.red} />}
                </Press>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {picked && (
        <Feedback
          correct={correct}
          answer={showMeaning ? word.translation?.text ?? word.dutch : word.dutch}
          detail={showMeaning ? word.dutch : null}
          speakText={word.dutch}
          onNext={() => onDone([{ wordId: word.id, correct, kind: step.kind }])}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photoWrap: { borderRadius: 24, overflow: 'hidden', backgroundColor: C.white, ...shadow },
  photo: { width: '100%', aspectRatio: 16 / 10, backgroundColor: C.greenWash },
  promptCard: { marginTop: 14, backgroundColor: C.white, borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 20, ...shadow },
  promptText: { fontFamily: F.display, fontSize: 32, lineHeight: 40, color: C.navy, writingDirection: 'auto' },
  sentence: { fontFamily: F.display, fontSize: 28, lineHeight: 37, color: C.navy, letterSpacing: -0.3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  choice: { flex: 1, minHeight: 64, borderRadius: 18, borderWidth: 2.5, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  meaning: { fontFamily: F.bodyBold, fontSize: 22, lineHeight: 29, writingDirection: 'auto' },
  right: { borderColor: C.green, backgroundColor: C.greenWash },
  wrong: { borderColor: C.red, backgroundColor: C.redSoft },
});
