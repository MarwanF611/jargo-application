import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FitWord } from '@/components/fit-word';
import { Button, SpeakButton, T } from '@/components/ui';
import { C, F, shadow } from '@/constants/theme';
import { speak } from '@/lib/speech';
import type { Word } from '@/lib/types';

import { ex, useAutoSpeak, type Answer } from './shared';

/** A new word: picture, sound, your own language and an example. Nothing to answer. */
export function LearnCard({ word, onDone }: { word: Word; onDone: (a: Answer[]) => void }) {
  useAutoSpeak(word.dutch);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ex.body}>
        <T variant="heading">Kijk en luister</T>
        <T variant="small" style={{ marginTop: 2 }}>
          Tik op de luidspreker om opnieuw te luisteren.
        </T>

        <View style={styles.photoWrap}>
          {word.imageUrl ? (
            <Image source={word.imageUrl} style={styles.photo} contentFit="cover" transition={150} accessibilityLabel={`Foto: ${word.dutch}`} />
          ) : (
            <View style={[styles.photo, styles.noPhoto]}>
              <Ionicons name="image-outline" size={48} color={C.muted} />
            </View>
          )}
        </View>

        <View style={styles.wordCard}>
          <T variant="label">Nederlands</T>
          <View style={styles.wordRow}>
            <View style={{ flex: 1 }}>
              <FitWord text={word.dutch} syllables={word.syllables} size={40} color={C.navy} style={{ letterSpacing: -0.8 }} />
              {word.syllables && <T variant="small">{word.syllables}</T>}
            </View>
            <SpeakButton text={word.dutch} size={68} />
          </View>

          {word.translation && (
            <View style={styles.translation}>
              <View style={styles.langBadge}>
                <T style={styles.langText}>{word.translation.language.toUpperCase()}</T>
              </View>
              <T style={styles.translationText}>{word.translation.text}</T>
            </View>
          )}

          {word.exampleNl && (
            <View style={styles.example}>
              <SpeakButton text={word.exampleNl} size={44} tone="soft" label="Luister naar de zin" />
              <T style={styles.exampleText}>{word.exampleNl}</T>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={ex.footer}>
        <Button label="Opnieuw" icon="volume-high" variant="secondary" onPress={() => speak(word.dutch, { slower: true })} style={{ flex: 1, paddingHorizontal: 12 }} accessibilityLabel="Nog een keer luisteren, trager" />
        <Button label="Volgende" iconRight="arrow-forward" onPress={() => onDone([{ wordId: word.id, correct: null, kind: 'learn' }])} style={{ flex: 1.2, paddingHorizontal: 12 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  photoWrap: { marginTop: 16, borderRadius: 24, overflow: 'hidden', backgroundColor: C.white, ...shadow },
  photo: { width: '100%', aspectRatio: 4 / 3, backgroundColor: C.greenWash },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  wordCard: { marginTop: 16, backgroundColor: C.white, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 20 },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  translation: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line },
  langBadge: { backgroundColor: C.canvas, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  langText: { fontFamily: F.bodyBold, fontSize: 13, color: C.muted },
  translationText: { fontFamily: F.bodyBold, fontSize: 24, lineHeight: 32, color: C.ink, flex: 1, writingDirection: 'auto' },
  example: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, backgroundColor: C.greenWash, borderRadius: 16, padding: 12 },
  exampleText: { flex: 1, fontFamily: F.bodyMedium, fontSize: 18, lineHeight: 25 },
});

