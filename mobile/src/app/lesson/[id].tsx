import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FitWord } from '@/components/fit-word';
import { Match } from '@/components/exercises/match';
import { LearnCard } from '@/components/exercises/learn';
import { PhotoChoice } from '@/components/exercises/photo-choice';
import { Speak } from '@/components/exercises/speak';
import { Spell } from '@/components/exercises/spell';
import { toServerResults, type Answer } from '@/components/exercises/shared';
import { WordChoice } from '@/components/exercises/word-choice';
import { Button, Message, Press, ProgressBar, SpeakButton, T } from '@/components/ui';
import { C, F, S } from '@/constants/theme';
import { api, today } from '@/lib/api';
import { feel } from '@/lib/feedback';
import { shuffle } from '@/lib/gap';
import { forgetPrefetched, loadLesson } from '@/lib/prefetch';
import { stopSpeaking } from '@/lib/speech';
import type { Item, LessonData, PlanStep, Word } from '@/lib/types';

/**
 * One practice round (about 3-4 minutes). The server picks the steps from the
 * worker's hidden rating: new words get a picture card, then a mix of
 * exercises that is not too easy and not too hard. Wrong answers on
 * multiple-choice questions come back once at the end.
 */

const RETRYABLE = new Set<PlanStep['kind']>(['pick_photo', 'listen_sentence', 'name_word', 'translate', 'cloze']);

export default function LessonSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<LessonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [steps, setSteps] = useState<PlanStep[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Answer[]>([]);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  function start(d: LessonData) {
    setData(d);
    setSteps(d.plan);
    setIndex(0);
    setResults([]);
    setStartedAt(Date.now());
    setRound((r) => r + 1);
  }

  useEffect(() => {
    let active = true;
    loadLesson(id).then(
      (d) => {
        if (!active) return;
        setData(d);
        setSteps(d.plan);
      },
      (e) => active && setError(e instanceof Error ? e.message : 'Er ging iets mis.'),
    );
    return () => {
      active = false;
      stopSpeaking();
    };
  }, [id]);

  const items = useMemo(() => {
    const map = new Map<string, Item>();
    for (const i of [...(data?.words ?? []), ...(data?.extra ?? [])]) map.set(i.id, i);
    return map;
  }, [data]);
  const item = (itemId: string) => items.get(itemId)!;

  const finished = data !== null && steps.length > 0 && index >= steps.length;
  const step = steps[index];

  function onStepDone(answers: Answer[]) {
    const isRetry = 'retry' in step && step.retry;
    // Only the first try counts for progress and for the hidden rating.
    if (!isRetry) setResults((r) => [...r, ...answers]);
    if (!isRetry && RETRYABLE.has(step.kind) && answers[0]?.correct === false && 'optionIds' in step) {
      // The missed question comes back near the end, but before the closing speaking exercise.
      const again = { ...step, retry: true, optionIds: shuffle(step.optionIds) };
      setSteps((s) => (s.length && s[s.length - 1].kind === 'speak' ? [...s.slice(0, -1), again, s[s.length - 1]] : [...s, again]));
    }
    setIndex((i) => i + 1);
  }

  function saveAndLeave() {
    stopSpeaking();
    if (results.length > 0) {
      const seconds = Math.min(1800, Math.round((Date.now() - startedAt) / 1000));
      forgetPrefetched();
      api('/api/worker/session', { method: 'POST', body: { day: today(), seconds, results: toServerResults(results) } }).catch(() => {});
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
  if (!data) return <SafeAreaView style={styles.safe} />;
  if (data.words.length === 0 || data.plan.length === 0) {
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
          // Reload so the next round is planned with the updated hidden rating.
          loadLesson(id).then(start, () => start(data));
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
        <StepView step={step} item={item} onDone={onStepDone} speechCheck={data.features?.speechCheck ?? false} />
      </Animated.View>
    </SafeAreaView>
  );
}

function StepView({ step, item, onDone, speechCheck }: { step: PlanStep; item: (id: string) => Item; onDone: (a: Answer[]) => void; speechCheck: boolean }) {
  switch (step.kind) {
    case 'learn':
      return <LearnCard word={item(step.wordId) as Word} onDone={onDone} />;
    case 'pick_photo':
    case 'listen_sentence':
      return <PhotoChoice step={step} item={item} onDone={onDone} />;
    case 'name_word':
    case 'translate':
    case 'cloze':
      return <WordChoice step={step} item={item} onDone={onDone} />;
    case 'match':
      return <Match step={step} item={item} onDone={onDone} />;
    case 'spell':
      return <Spell step={step} item={item} onDone={onDone} />;
    case 'speak':
      return <Speak step={step} item={item} onDone={onDone} speechCheck={speechCheck} />;
  }
}

// ---------------------------------------------------------------- finish

function Finish({ results, words, startedAt, onAgain }: { results: Answer[]; words: Word[]; startedAt: number; onAgain: () => void }) {
  const [saved, setSaved] = useState<'saving' | 'saved' | 'failed'>('saving');
  const answers = results.filter((r) => r.correct !== null);
  const right = answers.filter((r) => r.correct).length;
  const practiced = words.filter((w) => results.some((r) => r.wordId === w.id));
  const [minutes] = useState(() => Math.max(1, Math.round((Date.now() - startedAt) / 60000)));

  const save = useMemo(
    () => () => {
      setSaved('saving');
      forgetPrefetched();
      const seconds = Math.min(1800, Math.round((Date.now() - startedAt) / 1000));
      api('/api/worker/session', { method: 'POST', body: { day: today(), seconds, results: toServerResults(results) } }).then(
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
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: S.gutter, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.white },
  trophy: { marginTop: 24, width: 116, height: 116, borderRadius: 58, backgroundColor: C.amberSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 8, borderColor: C.white },
  finishWords: { alignSelf: 'stretch', gap: 10, marginTop: 28 },
  finishWord: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 8, paddingRight: 12 },
  finishImage: { width: 52, height: 52, borderRadius: 12, backgroundColor: C.greenWash },
  saveError: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', marginTop: 20, padding: 12, borderRadius: 14, backgroundColor: C.redSoft },
  retry: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
});
