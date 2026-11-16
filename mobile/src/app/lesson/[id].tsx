import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FitWord } from '@/components/fit-word';
import { Button, Message, Press, ProgressBar, SpeakButton, T } from '@/components/ui';
import { C, F, S, shadow } from '@/constants/theme';
import { api, today } from '@/lib/api';
import { feel } from '@/lib/feedback';
import { speak, stopSpeaking } from '@/lib/speech';
import type { LessonData, Word } from '@/lib/types';

/**
 * One practice round (± 3 minutes):
 *  1. New words: look at the picture, listen, see your own language.
 *  2. Quiz: hear a word → tap the right picture, or see a picture → tap the word.
 *  3. Wrong answers come back once at the end.
 *  4. Result screen. Progress is saved to the server.
 */

const ROUND_SIZE = 5;

type Option = { id: string; dutch: string; imageUrl: string | null; translation: Word['translation'] };
type Step =
  | { kind: 'learn'; word: Word }
  | { kind: 'listen'; word: Word; options: Option[]; retry?: boolean }
  | { kind: 'name'; word: Word; options: Option[]; retry?: boolean };
type Result = { wordId: string; correct: boolean | null };

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildRound(data: LessonData): Step[] {
  // Least-known words first; lesson order breaks ties.
  const pick = [...data.words].sort((a, b) => a.level - b.level).slice(0, ROUND_SIZE);
  const pool: Option[] = [...data.words, ...data.extra];
  const learn: Step[] = pick.filter((w) => !w.seen || w.level === 0).map((word) => ({ kind: 'learn', word }));

  const quiz: Step[] = shuffle(pick).map((word) => {
    const others = shuffle(pool.filter((o) => o.id !== word.id && o.dutch.toLowerCase() !== word.dutch.toLowerCase()));
    const withImage = others.filter((o) => o.imageUrl);
    const canListen = word.imageUrl && withImage.length >= 2;
    // New words: the easier "listen and point" game. Known words: also "what is this?".
    if (canListen && (word.level === 0 || Math.random() < 0.5)) {
      return { kind: 'listen', word, options: shuffle([word, ...withImage.slice(0, 3)]) };
    }
    return { kind: 'name', word, options: shuffle([word, ...others.slice(0, 2)]) };
  });
  return [...learn, ...quiz];
}

export default function LessonSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<LessonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [steps, setSteps] = useState<Step[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  function start(d: LessonData) {
    setData(d);
    setSteps(buildRound(d));
    setIndex(0);
    setResults([]);
    setStartedAt(Date.now());
    setRound((r) => r + 1);
  }

  useEffect(() => {
    let active = true;
    api<LessonData>(`/api/worker/lessons/${id}`).then(
      (d) => {
        if (!active) return;
        setData(d);
        setSteps(buildRound(d));
      },
      (e) => active && setError(e instanceof Error ? e.message : 'Er ging iets mis.'),
    );
    return () => {
      active = false;
      stopSpeaking();
    };
  }, [id]);

  const finished = data !== null && steps.length > 0 && index >= steps.length;
  const step = steps[index];

  function next(result?: Result, retryStep?: Step) {
    if (result) setResults((r) => [...r, result]);
    // A wrong answer comes back once at the end of the round.
    if (retryStep) setSteps((s) => [...s, retryStep]);
    setIndex((i) => i + 1);
  }

  function saveAndLeave() {
    stopSpeaking();
    if (results.length > 0) {
      const seconds = Math.min(1800, Math.round((Date.now() - startedAt) / 1000));
      api('/api/worker/session', { method: 'POST', body: { day: today(), seconds, results } }).catch(() => {});
    }
    router.back();
  }

  function confirmExit() {
    if (results.length === 0) return router.back();
    const message = 'Wat je al deed, wordt bewaard.';
    if (Platform.OS === 'web') {
      if (window.confirm(`Stoppen met oefenen?\n\n${message}`)) saveAndLeave();
      return;
    }
    Alert.alert('Stoppen met oefenen?', message, [
      { text: 'Verder oefenen', style: 'cancel' },
      { text: 'Stoppen', style: 'destructive', onPress: saveAndLeave },
    ]);
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <Message title="Dat lukte niet" text={error} action={<Button label="Terug" icon="arrow-back" onPress={() => router.back()} />} />
      </SafeAreaView>
    );
  }
  if (!data) {
    return <SafeAreaView style={styles.safe} />;
  }
  if (data.words.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <Message
          icon="hourglass-outline"
          title="Nog even geduld"
          text="De woorden van deze les worden nog klaargezet."
          action={<Button label="Terug" icon="arrow-back" onPress={() => router.back()} />}
        />
      </SafeAreaView>
    );
  }

  if (finished) {
    return (
      <Finish
        results={results}
        words={data.words}
        startedAt={startedAt}
        onAgain={() => {
          // Reload so levels (and so the next words) are up to date.
          api<LessonData>(`/api/worker/lessons/${id}`).then(start, () => data && start(data));
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Press onPress={confirmExit} style={styles.close} accessibilityLabel="Stoppen">
          <Ionicons name="close" size={30} color={C.ink} />
        </Press>
        <View style={{ flex: 1 }}>
          <ProgressBar value={(index / steps.length) * 100} height={12} />
        </View>
        <T style={styles.counter}>
          {index + 1}/{steps.length}
        </T>
      </View>

      <Animated.View key={`${round}-${index}`} entering={FadeIn.duration(220)} style={{ flex: 1 }}>
        {step.kind === 'learn' && <LearnCard word={step.word} onNext={() => next({ wordId: step.word.id, correct: null })} />}
        {step.kind === 'listen' && (
          <ListenQuiz
            step={step}
            onAnswer={(correct) =>
              next(step.retry ? undefined : { wordId: step.word.id, correct }, correct || step.retry ? undefined : { ...step, retry: true, options: shuffle(step.options) })
            }
          />
        )}
        {step.kind === 'name' && (
          <NameQuiz
            step={step}
            onAnswer={(correct) =>
              next(step.retry ? undefined : { wordId: step.word.id, correct }, correct || step.retry ? undefined : { ...step, retry: true, options: shuffle(step.options) })
            }
          />
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------- learn

function LearnCard({ word, onNext }: { word: Word; onNext: () => void }) {
  useEffect(() => {
    const t = setTimeout(() => speak(word.dutch), 350);
    return () => clearTimeout(t);
  }, [word.dutch]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.body}>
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

      <View style={styles.footer}>
        <Button label="Opnieuw" icon="volume-high" variant="secondary" onPress={() => speak(word.dutch, { slower: true })} style={{ flex: 1, paddingHorizontal: 12 }} accessibilityLabel="Nog een keer luisteren, trager" />
        <Button label="Volgende" iconRight="arrow-forward" onPress={onNext} style={{ flex: 1.2, paddingHorizontal: 12 }} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- quizzes

function useAnswer(word: Word, onAnswer: (correct: boolean) => void) {
  const [picked, setPicked] = useState<string | null>(null);
  const correct = picked === word.id;
  function pick(id: string) {
    if (picked) return;
    setPicked(id);
    if (id === word.id) {
      feel.correct();
    } else {
      feel.wrong();
      // Say the right word so they hear it once more.
      setTimeout(() => speak(word.dutch), 300);
    }
  }
  return { picked, correct, pick, done: () => onAnswer(correct) };
}

function ListenQuiz({ step, onAnswer }: { step: Extract<Step, { kind: 'listen' }>; onAnswer: (correct: boolean) => void }) {
  const { picked, correct, pick, done } = useAnswer(step.word, onAnswer);
  useEffect(() => {
    const t = setTimeout(() => speak(step.word.dutch), 350);
    return () => clearTimeout(t);
  }, [step.word.dutch]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.quizHead}>
          <SpeakButton text={step.word.dutch} size={76} label="Luister naar het woord" />
          <View style={{ flex: 1 }}>
            <T variant="heading">Luister.</T>
            <T variant="heading" style={{ color: C.muted }}>
              Welke foto is het?
            </T>
          </View>
        </View>

        <View style={styles.grid}>
          {step.options.map((o) => {
            const isRight = picked && o.id === step.word.id;
            const isWrong = picked === o.id && o.id !== step.word.id;
            return (
              <Press
                key={o.id}
                onPress={() => pick(o.id)}
                disabled={Boolean(picked)}
                accessibilityLabel={picked ? o.dutch : 'Foto kiezen'}
                style={[styles.option, isRight && styles.optionRight, isWrong && styles.optionWrong, picked && !isRight && !isWrong && { opacity: 0.45 }]}
              >
                <Image source={o.imageUrl} style={styles.optionImage} contentFit="cover" />
                {picked && (isRight || isWrong) && (
                  <Animated.View entering={ZoomIn.duration(200)} style={[styles.mark, { backgroundColor: isRight ? C.green : C.red }]}>
                    <Ionicons name={isRight ? 'checkmark' : 'close'} size={26} color={C.white} />
                  </Animated.View>
                )}
                {picked && (isRight || isWrong) && (
                  <View style={styles.optionLabel}>
                    <FitWord text={o.dutch} syllables={'syllables' in o ? (o.syllables as string | null) : null} size={16} font={F.bodyBold} align="center" />
                  </View>
                )}
              </Press>
            );
          })}
        </View>
      </ScrollView>
      {picked && <Feedback correct={correct} word={step.word} onNext={done} />}
    </View>
  );
}

function NameQuiz({ step, onAnswer }: { step: Extract<Step, { kind: 'name' }>; onAnswer: (correct: boolean) => void }) {
  const { picked, correct, pick, done } = useAnswer(step.word, onAnswer);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.body}>
        <T variant="heading">Wat is dit?</T>
        <T variant="small" style={{ marginTop: 2 }}>
          Tik op 🔊 om te luisteren. Kies dan het juiste woord.
        </T>
        <View style={[styles.photoWrap, { marginTop: 16 }]}>
          {step.word.imageUrl ? (
            <Image source={step.word.imageUrl} style={[styles.photo, { aspectRatio: 16 / 10 }]} contentFit="cover" />
          ) : (
            <View style={[styles.photo, styles.noPhoto, { aspectRatio: 16 / 10 }]}>
              <T style={styles.translationText}>{step.word.translation?.text ?? '?'}</T>
            </View>
          )}
        </View>
        <View style={{ gap: 12, marginTop: 18 }}>
          {step.options.map((o) => {
            const isRight = picked && o.id === step.word.id;
            const isWrong = picked === o.id && o.id !== step.word.id;
            return (
              <View key={o.id} style={styles.choiceRow}>
                <SpeakButton text={o.dutch} size={56} tone="soft" />
                <Press
                  onPress={() => pick(o.id)}
                  disabled={Boolean(picked)}
                  accessibilityLabel={`Kies ${o.dutch}`}
                  style={[styles.choice, isRight && styles.optionRight, isWrong && styles.optionWrong, picked && !isRight && !isWrong && { opacity: 0.45 }]}
                >
                  <View style={{ flex: 1 }}>
                    <FitWord text={o.dutch} syllables={'syllables' in o ? (o.syllables as string | null) : null} size={21} font={F.bodyBold} />
                  </View>
                  {isRight && <Ionicons name="checkmark-circle" size={28} color={C.green} />}
                  {isWrong && <Ionicons name="close-circle" size={28} color={C.red} />}
                </Press>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {picked && <Feedback correct={correct} word={step.word} onNext={done} />}
    </View>
  );
}

function Feedback({ correct, word, onNext }: { correct: boolean; word: Word; onNext: () => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={[styles.feedback, { backgroundColor: correct ? C.greenSoft : C.redSoft }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Ionicons name={correct ? 'happy' : 'refresh-circle'} size={40} color={correct ? C.green : C.red} />
        <View style={{ flex: 1 }}>
          <T style={[styles.feedbackTitle, { color: correct ? C.green : C.red }]}>{correct ? 'Goed zo!' : 'Bijna!'}</T>
          {!correct && (
            <>
              <T style={{ fontFamily: F.bodyMedium, fontSize: 17 }}>Het juiste woord is</T>
              <FitWord text={word.dutch} syllables={word.syllables} size={20} font={F.bodyBold} />
            </>
          )}
        </View>
        {!correct && <SpeakButton text={word.dutch} size={48} tone="white" />}
      </View>
      <Button label="Verder" iconRight="arrow-forward" onPress={onNext} style={{ marginTop: 14 }} />
    </Animated.View>
  );
}

// ---------------------------------------------------------------- finish

function Finish({ results, words, startedAt, onAgain }: { results: Result[]; words: Word[]; startedAt: number; onAgain: () => void }) {
  const [saved, setSaved] = useState<'saving' | 'saved' | 'failed'>('saving');
  const answers = results.filter((r) => r.correct !== null);
  const right = answers.filter((r) => r.correct).length;
  const practiced = words.filter((w) => results.some((r) => r.wordId === w.id));
  const [minutes] = useState(() => Math.max(1, Math.round((Date.now() - startedAt) / 60000)));

  const save = useMemo(
    () => () => {
      setSaved('saving');
      const seconds = Math.min(1800, Math.round((Date.now() - startedAt) / 1000));
      api('/api/worker/session', { method: 'POST', body: { day: today(), seconds, results } }).then(
        () => setSaved('saved'),
        () => setSaved('failed'),
      );
    },
    [results, startedAt],
  );

  // Save once, even if the effect runs twice in development.
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    save();
    feel.correct();
  }, [save]);

  const great = answers.length > 0 && right / answers.length >= 0.8;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.body, { alignItems: 'center' }]}>
        <Animated.View entering={ZoomIn.duration(300)} style={styles.trophy}>
          <Ionicons name={great ? 'trophy' : 'thumbs-up'} size={56} color={C.amber} />
        </Animated.View>
        <T variant="title" style={{ textAlign: 'center', marginTop: 18 }}>
          {great ? 'Super gedaan!' : 'Goed gedaan!'}
        </T>
        <T style={{ textAlign: 'center', color: C.muted, marginTop: 6 }}>
          {right} van {answers.length} goed · {minutes} min
        </T>

        <View style={styles.finishWords}>
          {practiced.map((w, i) => (
            <Animated.View key={w.id} entering={FadeInDown.duration(260).delay(80 + i * 50)} style={styles.finishWord}>
              {w.imageUrl ? <Image source={w.imageUrl} style={styles.finishImage} contentFit="cover" /> : <View style={styles.finishImage} />}
              <View style={{ flex: 1 }}>
                <FitWord text={w.dutch} syllables={w.syllables} size={19} font={F.bodyBold} />
              </View>
              <SpeakButton text={w.dutch} size={40} tone="soft" />
            </Animated.View>
          ))}
        </View>

        {saved === 'failed' && (
          <View style={styles.saveError}>
            <Ionicons name="cloud-offline" size={22} color={C.red} />
            <T style={{ flex: 1, color: C.red, fontFamily: F.bodyMedium }}>Niet bewaard. Geen internet?</T>
            <Press onPress={save} style={styles.retry} accessibilityLabel="Opnieuw bewaren">
              <T style={{ fontFamily: F.bodyBold, color: C.red }}>Opnieuw</T>
            </Press>
          </View>
        )}
      </ScrollView>
      <View style={[styles.footer, { flexDirection: 'column' }]}>
        <Button label="Klaar" icon="checkmark" onPress={() => router.back()} loading={saved === 'saving'} />
        <Button label="Nog een ronde" icon="refresh" variant="secondary" onPress={onAgain} disabled={saved === 'saving'} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: S.gutter, paddingTop: 8, paddingBottom: 12 },
  close: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  counter: { fontFamily: F.bodyBold, fontSize: 16, color: C.muted, minWidth: 40, textAlign: 'right' },
  body: { padding: S.gutter, paddingBottom: 24 },
  photoWrap: { marginTop: 16, borderRadius: 24, overflow: 'hidden', backgroundColor: C.white, ...shadow },
  photo: { width: '100%', aspectRatio: 4 / 3, backgroundColor: C.greenWash },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  wordCard: { marginTop: 16, backgroundColor: C.white, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 20 },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  bigWord: { fontFamily: F.display, fontSize: 40, lineHeight: 46, color: C.navy, letterSpacing: -0.8 },
  translation: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line },
  langBadge: { backgroundColor: C.canvas, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  langText: { fontFamily: F.bodyBold, fontSize: 13, color: C.muted },
  translationText: { fontFamily: F.bodyBold, fontSize: 24, lineHeight: 32, color: C.ink, flex: 1, writingDirection: 'auto' },
  example: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, backgroundColor: C.greenWash, borderRadius: 16, padding: 12 },
  exampleText: { flex: 1, fontFamily: F.bodyMedium, fontSize: 18, lineHeight: 25 },
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: S.gutter, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.white },
  quizHead: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  option: { flexBasis: '47%', flexGrow: 1, aspectRatio: 1, borderRadius: 20, overflow: 'hidden', borderWidth: 4, borderColor: C.white, backgroundColor: C.white, ...shadow },
  optionImage: { width: '100%', height: '100%' },
  optionRight: { borderColor: C.green, backgroundColor: C.greenWash },
  optionWrong: { borderColor: C.red, backgroundColor: C.redSoft },
  mark: { position: 'absolute', top: 8, right: 8, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.94)', paddingVertical: 6, paddingHorizontal: 10 },
  optionLabelText: { fontFamily: F.bodyBold, fontSize: 16, textAlign: 'center' },
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  choice: { flex: 1, minHeight: 64, borderRadius: 18, borderWidth: 2.5, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  choiceText: { flex: 1, fontFamily: F.bodyBold, fontSize: 21 },
  feedback: { paddingHorizontal: S.gutter, paddingTop: 16, paddingBottom: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  feedbackTitle: { fontFamily: F.display, fontSize: 24 },
  trophy: { marginTop: 24, width: 116, height: 116, borderRadius: 58, backgroundColor: C.amberSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 8, borderColor: C.white },
  finishWords: { alignSelf: 'stretch', gap: 10, marginTop: 28 },
  finishWord: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 8, paddingRight: 12 },
  finishImage: { width: 52, height: 52, borderRadius: 12, backgroundColor: C.greenWash },
  finishText: { flex: 1, fontFamily: F.bodyBold, fontSize: 19 },
  saveError: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', marginTop: 20, padding: 12, borderRadius: 14, backgroundColor: C.redSoft },
  retry: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
});
