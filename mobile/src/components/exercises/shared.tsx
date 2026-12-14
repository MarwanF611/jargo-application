import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { FitWord } from '@/components/fit-word';
import { Button, SpeakButton, T } from '@/components/ui';
import { C, F, S } from '@/constants/theme';
import { feel } from '@/lib/feedback';
import { speak } from '@/lib/speech';
import type { ExerciseKind, Item } from '@/lib/types';

export type Answer = { wordId: string; correct: boolean | null; kind: ExerciseKind };

/** What the server wants to hear after a round. Word cards carry no kind. */
export function toServerResults(answers: Answer[]) {
  return answers.map((a) => ({ wordId: a.wordId, correct: a.correct, kind: a.kind === 'learn' ? undefined : a.kind }));
}

/** What every exercise gets: its step, a way to look up words, and a way to report back. */
export type ExerciseProps<Step> = {
  step: Step;
  item: (id: string) => Item;
  onDone: (answers: Answer[]) => void;
};

/** Say a word shortly after the screen appears, so the phone is not startled by sound mid-transition. */
export function useAutoSpeak(text: string | null | undefined) {
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => speak(text), 350);
    return () => clearTimeout(t);
  }, [text]);
}

/** Pick-one logic shared by all multiple-choice exercises. */
export function useChoice(correctId: string, hearOnWrong?: string) {
  const [picked, setPicked] = useState<string | null>(null);
  function pick(id: string) {
    if (picked) return;
    setPicked(id);
    if (id === correctId) {
      feel.correct();
    } else {
      feel.wrong();
      // Say the right word so the worker hears it once more.
      if (hearOnWrong) setTimeout(() => speak(hearOnWrong), 300);
    }
  }
  return { picked, correct: picked === correctId, pick };
}

/** Bottom sheet after an answer: right or wrong, what the answer was, and one big button. */
export function Feedback({
  correct,
  answer,
  detail,
  speakText,
  onNext,
}: {
  correct: boolean;
  answer: string;
  detail?: string | null;
  speakText?: string;
  onNext: () => void;
}) {
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={[styles.feedback, { backgroundColor: correct ? C.greenSoft : C.redSoft }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Ionicons name={correct ? 'happy' : 'refresh-circle'} size={40} color={correct ? C.green : C.red} />
        <View style={{ flex: 1 }}>
          <T style={[styles.feedbackTitle, { color: correct ? C.green : C.red }]}>{correct ? 'Goed zo!' : 'Bijna!'}</T>
          {!correct && (
            <>
              <T style={{ fontFamily: F.bodyMedium, fontSize: 17 }}>Het juiste antwoord is</T>
              <FitWord text={answer} size={20} font={F.bodyBold} />
            </>
          )}
          {detail ? (
            <T variant="small" style={{ marginTop: 2 }} numberOfLines={3}>
              {detail}
            </T>
          ) : null}
        </View>
        {!correct && speakText ? <SpeakButton text={speakText} size={48} tone="white" /> : null}
      </View>
      <Button label="Verder" iconRight="arrow-forward" onPress={onNext} style={{ marginTop: 14 }} />
    </Animated.View>
  );
}

export const ex = StyleSheet.create({
  body: { padding: S.gutter, paddingBottom: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: S.gutter,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
    backgroundColor: C.white,
  },
});

const styles = StyleSheet.create({
  feedback: { paddingHorizontal: S.gutter, paddingTop: 16, paddingBottom: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  feedbackTitle: { fontFamily: F.display, fontSize: 24 },
});
