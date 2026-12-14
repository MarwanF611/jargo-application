import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { FitWord } from '@/components/fit-word';
import { Button, Press, T } from '@/components/ui';
import { C, F, shadow } from '@/constants/theme';
import { feel } from '@/lib/feedback';
import { shuffle } from '@/lib/gap';
import { speak } from '@/lib/speech';
import type { PlanStep } from '@/lib/types';

import { ex, type ExerciseProps } from './shared';

type Step = Extract<PlanStep, { kind: 'match' }>;
type Pick = { side: 'photo' | 'word'; id: string };

/** Four photos, four words: tap a photo and its word to pair them. */
export function Match({ step, item, onDone }: ExerciseProps<Step>) {
  const words = step.wordIds.map(item);
  const [wordOrder] = useState(() => shuffle(step.wordIds));
  const [sel, setSel] = useState<Pick | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [flash, setFlash] = useState<string[]>([]);
  const done = matched.length === words.length;

  function tap(side: Pick['side'], id: string) {
    if (matched.includes(id)) return;
    if (side === 'word') speak(item(id).dutch);
    if (!sel || sel.side === side) {
      setSel({ side, id });
      return;
    }
    const photoId = side === 'photo' ? id : sel.id;
    const wordId = side === 'word' ? id : sel.id;
    if (photoId === wordId) {
      feel.correct();
      setMatched((m) => [...m, id]);
    } else {
      feel.wrong();
      // Both were confused with each other, so both count as "not yet known".
      setMissed((m) => Array.from(new Set([...m, photoId, wordId])));
      setFlash([photoId, wordId]);
      setTimeout(() => setFlash([]), 450);
    }
    setSel(null);
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ex.body}>
        <T variant="heading">Welk woord hoort bij welke foto?</T>
        <T variant="small" style={{ marginTop: 2, marginBottom: 16 }}>
          Tik een foto en dan het woord dat erbij past.
        </T>
        <View style={{ gap: 10 }}>
          {words.map((w, i) => {
            const right = item(wordOrder[i]);
            return (
              <View key={w.id} style={styles.row}>
                <Cell
                  onPress={() => tap('photo', w.id)}
                  selected={sel?.side === 'photo' && sel.id === w.id}
                  matched={matched.includes(w.id)}
                  flash={flash.includes(w.id)}
                  label="Foto kiezen"
                >
                  <Image source={w.imageUrl} style={StyleSheet.absoluteFill} contentFit="cover" />
                </Cell>
                <Cell
                  onPress={() => tap('word', right.id)}
                  selected={sel?.side === 'word' && sel.id === right.id}
                  matched={matched.includes(right.id)}
                  flash={flash.includes(right.id)}
                  label={`Woord ${right.dutch}`}
                >
                  <View style={styles.wordInner}>
                    <FitWord text={right.dutch} syllables={right.syllables} size={20} font={F.bodyBold} align="center" />
                  </View>
                </Cell>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {done && (
        <View style={ex.footer}>
          <Button
            label="Verder"
            iconRight="arrow-forward"
            style={{ flex: 1 }}
            onPress={() => onDone(words.map((w) => ({ wordId: w.id, correct: !missed.includes(w.id), kind: 'match' as const })))}
          />
        </View>
      )}
    </View>
  );
}

function Cell({
  children,
  onPress,
  selected,
  matched,
  flash,
  label,
}: {
  children: React.ReactNode;
  onPress: () => void;
  selected: boolean;
  matched: boolean;
  flash: boolean;
  label: string;
}) {
  return (
    <Press
      onPress={onPress}
      disabled={matched}
      accessibilityLabel={label}
      style={[styles.cell, selected && styles.selected, matched && styles.matched, flash && styles.flash]}
    >
      <View style={[StyleSheet.absoluteFill, matched && { opacity: 0.55 }]}>{children}</View>
      {matched && (
        <Animated.View entering={ZoomIn.duration(180)} style={styles.check}>
          <Ionicons name="checkmark" size={17} color={C.white} />
        </Animated.View>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  cell: { flex: 1, height: 92, borderRadius: 18, borderWidth: 3, borderColor: C.white, backgroundColor: C.white, overflow: 'hidden', ...shadow },
  wordInner: { flex: 1, justifyContent: 'center', paddingHorizontal: 14 },
  selected: { borderColor: C.green },
  matched: { borderColor: C.greenBright, backgroundColor: C.greenWash },
  flash: { borderColor: C.red, backgroundColor: C.redSoft },
  check: { position: 'absolute', top: 5, right: 5, width: 26, height: 26, borderRadius: 13, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
});
