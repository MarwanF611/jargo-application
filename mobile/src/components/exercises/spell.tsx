import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Press, SpeakButton, T } from '@/components/ui';
import { C, F, shadow } from '@/constants/theme';
import { feel } from '@/lib/feedback';
import { shuffle } from '@/lib/gap';
import { speak } from '@/lib/speech';
import type { PlanStep } from '@/lib/types';

import { Feedback, ex, useAutoSpeak, type ExerciseProps } from './shared';

type Step = Extract<PlanStep, { kind: 'spell' }>;

function scramble(word: string) {
  const letters = word.split('');
  if (new Set(letters).size < 2) return letters;
  for (let i = 0; i < 12; i++) {
    const mixed = shuffle(letters);
    if (mixed.join('') !== word) return mixed;
  }
  return letters.reverse();
}

/** Put the letters in the right order. The photo and the sound are the hint. */
export function Spell({ step, item, onDone }: ExerciseProps<Step>) {
  const word = item(step.wordId);
  const target = word.dutch.toLowerCase();
  const [tiles] = useState(() => scramble(target));
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const full = placed.length === tiles.length;
  const big = tiles.length > 9;
  useAutoSpeak(word.dutch);

  function check() {
    const ok = placed.map((i) => tiles[i]).join('') === target;
    setResult(ok);
    if (ok) feel.correct();
    else feel.wrong();
    speak(word.dutch);
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ex.body}>
        <View style={ex.head}>
          <SpeakButton text={word.dutch} size={64} label="Luister naar het woord" />
          <View style={{ flex: 1 }}>
            <T variant="heading">Maak het woord.</T>
            <T variant="small">Tik de letters in de juiste volgorde.</T>
          </View>
        </View>

        {word.imageUrl && <Image source={word.imageUrl} style={styles.photo} contentFit="cover" />}

        <View style={styles.slots}>
          {tiles.map((_, k) => {
            const idx = placed[k];
            const letter = idx === undefined ? '' : tiles[idx];
            return (
              <Press
                key={k}
                haptic={false}
                disabled={idx === undefined || result !== null}
                onPress={() => setPlaced((p) => p.filter((_x, n) => n !== k))}
                accessibilityLabel={letter ? `Letter ${letter}, tik om te verwijderen` : 'Lege plek'}
                style={[
                  styles.slot,
                  big && styles.slotSmall,
                  letter ? styles.slotFilled : null,
                  result === true && styles.slotRight,
                  result === false && styles.slotWrong,
                ]}
              >
                <T style={[styles.letter, big && { fontSize: 22 }]}>{letter}</T>
              </Press>
            );
          })}
        </View>

        <View style={styles.tiles}>
          {tiles.map((letter, i) => {
            const used = placed.includes(i);
            return (
              <Press
                key={i}
                scaleTo={0.92}
                disabled={used || result !== null || full}
                onPress={() => setPlaced((p) => [...p, i])}
                accessibilityLabel={`Letter ${letter}`}
                style={[styles.tile, big && styles.tileSmall, used && { opacity: 0.18 }]}
              >
                <T style={[styles.tileLetter, big && { fontSize: 24 }]}>{letter}</T>
              </Press>
            );
          })}
        </View>
      </ScrollView>

      {result === null ? (
        <View style={ex.footer}>
          <Button label="Wissen" icon="backspace-outline" variant="secondary" disabled={placed.length === 0} onPress={() => setPlaced([])} style={{ flex: 1, paddingHorizontal: 12 }} />
          <Button label="Controleer" icon="checkmark" disabled={!full} onPress={check} style={{ flex: 1.3, paddingHorizontal: 12 }} />
        </View>
      ) : (
        <Feedback correct={result} answer={word.dutch} speakText={word.dutch} onNext={() => onDone([{ wordId: word.id, correct: result, kind: 'spell' }])} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 150, borderRadius: 20, backgroundColor: C.greenWash, marginBottom: 20 },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  slot: { width: 44, height: 56, borderRadius: 12, borderBottomWidth: 4, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  slotSmall: { width: 34, height: 48 },
  slotFilled: { borderColor: C.navySoft },
  slotRight: { borderColor: C.green, backgroundColor: C.greenSoft },
  slotWrong: { borderColor: C.red, backgroundColor: C.redSoft },
  letter: { fontFamily: F.display, fontSize: 26, lineHeight: 32, color: C.navy },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 28 },
  tile: { width: 54, height: 58, borderRadius: 14, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', ...shadow },
  tileSmall: { width: 44, height: 50 },
  tileLetter: { fontFamily: F.display, fontSize: 28, lineHeight: 34, color: C.navy },
});
