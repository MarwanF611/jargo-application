import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { FitWord } from '@/components/fit-word';
import { Press, SpeakButton, T } from '@/components/ui';
import { C, F, shadow } from '@/constants/theme';
import type { ChoiceStep } from '@/lib/types';

import { Feedback, ex, useAutoSpeak, useChoice, type ExerciseProps } from './shared';

type Step = ChoiceStep;

/**
 * Listen, then tap the right photo.
 *  pick_photo:      you hear the word
 *  listen_sentence: you hear a sentence ("Draag je helm.") and pick the photo of the word in it
 */
export function PhotoChoice({ step, item, onDone }: ExerciseProps<Step>) {
  const word = item(step.wordId);
  const sentence = step.kind === 'listen_sentence' ? word.exampleNl ?? word.dutch : null;
  const heard = sentence ?? word.dutch;
  const { picked, correct, pick } = useChoice(word.id, word.dutch);
  useAutoSpeak(heard);
  const options = step.optionIds.map(item);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ex.body}>
        <View style={ex.head}>
          <SpeakButton text={heard} size={76} label={sentence ? 'Luister naar de zin' : 'Luister naar het woord'} />
          <View style={{ flex: 1 }}>
            <T variant="heading">{sentence ? 'Luister naar de zin.' : 'Luister.'}</T>
            <T variant="heading" style={{ color: C.muted }}>
              Welke foto past?
            </T>
          </View>
        </View>

        <View style={styles.grid}>
          {options.map((o) => {
            const isRight = !!picked && o.id === word.id;
            const isWrong = picked === o.id && o.id !== word.id;
            return (
              <Press
                key={o.id}
                onPress={() => pick(o.id)}
                disabled={Boolean(picked)}
                accessibilityLabel={picked ? o.dutch : 'Foto kiezen'}
                style={[styles.option, isRight && styles.right, isWrong && styles.wrong, picked && !isRight && !isWrong && { opacity: 0.45 }]}
              >
                <Image source={o.imageUrl} style={styles.image} contentFit="cover" />
                {picked && (isRight || isWrong) && (
                  <Animated.View entering={ZoomIn.duration(200)} style={[styles.mark, { backgroundColor: isRight ? C.green : C.red }]}>
                    <Ionicons name={isRight ? 'checkmark' : 'close'} size={26} color={C.white} />
                  </Animated.View>
                )}
                {picked && (isRight || isWrong) && (
                  <View style={styles.label}>
                    <FitWord text={o.dutch} syllables={o.syllables} size={16} font={F.bodyBold} align="center" />
                  </View>
                )}
              </Press>
            );
          })}
        </View>
      </ScrollView>
      {picked && (
        <Feedback
          correct={correct}
          answer={word.dutch}
          detail={sentence}
          speakText={heard}
          onNext={() => onDone([{ wordId: word.id, correct, kind: step.kind }])}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: { flexBasis: '47%', flexGrow: 1, aspectRatio: 1, borderRadius: 20, overflow: 'hidden', borderWidth: 4, borderColor: C.white, backgroundColor: C.white, ...shadow },
  image: { width: '100%', height: '100%' },
  right: { borderColor: C.green, backgroundColor: C.greenWash },
  wrong: { borderColor: C.red, backgroundColor: C.redSoft },
  mark: { position: 'absolute', top: 8, right: 8, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.94)', paddingVertical: 6, paddingHorizontal: 10 },
});

