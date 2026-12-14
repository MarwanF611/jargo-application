import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, cancelAnimation } from 'react-native-reanimated';

import { FitWord } from '@/components/fit-word';
import { Button, Press, SpeakButton, T } from '@/components/ui';
import { C, F, S, shadow } from '@/constants/theme';
import { checkSpeech, type SpeechCheck } from '@/lib/api';
import { feel } from '@/lib/feedback';
import { speak, stopSpeaking } from '@/lib/speech';
import type { PlanStep } from '@/lib/types';
import { discardRecording, useRecording } from '@/lib/use-recording';

import { ex, useAutoSpeak, type ExerciseProps } from './shared';

type Step = Extract<PlanStep, { kind: 'speak' }>;

/**
 * Say a word or sentence out loud. The phone records, the server turns the
 * recording into text, and we compare that with what should have been said.
 * Without a speech service on the server, workers rate themselves instead.
 */
export function Speak(props: ExerciseProps<Step> & { speechCheck: boolean }) {
  const { speechCheck, ...rest } = props;
  return speechCheck ? <RecordedSpeak {...rest} /> : <SelfRatedSpeak {...rest} />;
}

const MAX_SECONDS = { word: 6, sentence: 12 };
const MAX_TRIES = 2;

type Phase =
  | { name: 'idle' }
  | { name: 'starting' } // the microphone is being switched on; this can take a moment
  | { name: 'recording' }
  | { name: 'checking' }
  | { name: 'result'; check: SpeechCheck }
  | { name: 'nothing' } // we heard no speech at all
  | { name: 'problem'; uri: string | null } // the check itself failed (no internet, service down)
  | { name: 'denied'; blocked: boolean };

function RecordedSpeak({ step, item, onDone }: ExerciseProps<Step>) {
  const word = item(step.wordId);
  const wholeSentence = step.target === 'sentence' && !!word.exampleNl;
  const text = wholeSentence ? word.exampleNl! : word.dutch;
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [tries, setTries] = useState(0);
  const [firstTry, setFirstTry] = useState<boolean | null>(null);
  const recording = useRecording();
  const recordingUri = useRef<string | null>(null);
  const limitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxMillis = MAX_SECONDS[wholeSentence ? 'sentence' : 'word'] * 1000;
  useAutoSpeak(text);

  useEffect(
    () => () => {
      // Leaving the screen: drop the timer and throw any recording away.
      if (limitTimer.current) clearTimeout(limitTimer.current);
      discardRecording(recordingUri.current);
    },
    [],
  );

  async function begin() {
    stopSpeaking();
    feel.tap();
    setPhase({ name: 'starting' });
    const result = await recording.start();
    if (result === 'started') {
      // Cut the recording off by itself after a while: a long silence costs money and tells us nothing.
      limitTimer.current = setTimeout(() => void finishRecording(), maxMillis);
      return setPhase({ name: 'recording' });
    }
    if (result === 'denied' || result === 'blocked') return setPhase({ name: 'denied', blocked: result === 'blocked' });
    setPhase({ name: 'problem', uri: null });
  }

  async function finishRecording() {
    if (limitTimer.current) clearTimeout(limitTimer.current);
    limitTimer.current = null;
    const uri = await recording.stop();
    recordingUri.current = uri;
    if (!uri) return setPhase({ name: 'nothing' });
    await check(uri);
  }

  async function check(uri: string) {
    setPhase({ name: 'checking' });
    try {
      const result = await checkSpeech(uri, word.id, wholeSentence ? 'sentence' : 'word');
      discardRecording(uri);
      recordingUri.current = null;
      if (!result.heardAnything) return setPhase({ name: 'nothing' });
      const attempt = tries + 1;
      setTries(attempt);
      if (firstTry === null) setFirstTry(result.passed);
      if (result.passed) feel.correct();
      else feel.wrong();
      // Say the right answer once more after a miss, so they can hear what to aim for.
      if (!result.passed && attempt >= MAX_TRIES) setTimeout(() => speak(text), 400);
      setPhase({ name: 'result', check: result });
    } catch {
      setPhase({ name: 'problem', uri });
    }
  }

  function finish(correct: boolean | null) {
    discardRecording(recordingUri.current);
    onDone([{ wordId: word.id, correct, kind: 'speak' }]);
  }

  const passed = phase.name === 'result' && phase.check.passed;
  const failedForGood = phase.name === 'result' && !phase.check.passed && tries >= MAX_TRIES;
  const busy = phase.name === 'starting' || phase.name === 'checking';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ex.body}>
        <T variant="heading">{wholeSentence ? 'Zeg de zin.' : 'Zeg het woord.'}</T>
        <T variant="small" style={{ marginTop: 2 }}>
          Luister eerst. Tik op de microfoon en zeg het zelf.
        </T>

        <View style={styles.card}>
          <T variant="label">Nederlands</T>
          {phase.name === 'result' ? (
            <ColoredWords words={phase.check.words} big={!wholeSentence} />
          ) : wholeSentence ? (
            <T style={styles.sentence}>{text}</T>
          ) : (
            <FitWord text={text} syllables={word.syllables} size={40} style={{ marginTop: 6 }} />
          )}
          <View style={styles.listen}>
            <SpeakButton text={text} size={60} label="Luister" />
            <Button label="Langzaam" icon="walk" variant="light" onPress={() => speak(text, { slower: true })} style={{ flex: 1, minHeight: 60 }} accessibilityLabel="Luister langzaam" />
          </View>
          {word.translation && (
            <View style={styles.translation}>
              <View style={styles.badge}>
                <T style={styles.badgeText}>{word.translation.language.toUpperCase()}</T>
              </View>
              <T style={styles.translationText}>{word.translation.text}</T>
            </View>
          )}
        </View>

        <View style={styles.stage}>
          {phase.name === 'idle' && <MicButton onPress={begin} caption="Tik en zeg het" />}
          {phase.name === 'starting' && <MicButton waiting caption="Even wachten…" />}
          {phase.name === 'recording' && <MicButton recording onPress={finishRecording} caption="Ik luister… Tik als je klaar bent" />}
          {phase.name === 'checking' && (
            <Animated.View entering={FadeIn.duration(150)} style={{ alignItems: 'center' }}>
              <View style={[styles.mic, { backgroundColor: C.canvas }]}>
                <Ionicons name="ear" size={42} color={C.muted} />
              </View>
              <T style={styles.caption}>Even luisteren…</T>
            </Animated.View>
          )}
          {phase.name === 'nothing' && (
            <Notice
              icon="volume-mute"
              title="Ik hoorde niets"
              text="Houd de telefoon dichter bij je mond en praat wat luider."
              action={<Button label="Probeer opnieuw" icon="mic" onPress={begin} />}
            />
          )}
          {phase.name === 'problem' && (
            <Notice
              icon="cloud-offline"
              title="Controleren lukt nu niet"
              text="Er is even geen verbinding. Je antwoord telt niet mee als je overslaat."
              action={<Button label="Probeer opnieuw" icon="refresh" onPress={() => (phase.uri ? check(phase.uri) : begin())} />}
            />
          )}
          {phase.name === 'denied' && (
            <Notice
              icon="mic-off"
              title="Jargo mag de microfoon niet gebruiken"
              text={phase.blocked ? 'Zet de microfoon aan bij de instellingen van je telefoon. Dan kun je hardop oefenen.' : 'Zonder microfoon kan Jargo je niet horen.'}
              action={
                phase.blocked ? (
                  <View style={{ gap: 10 }}>
                    <Button label="Naar instellingen" icon="settings-outline" onPress={() => Linking.openSettings()} />
                    <Button label="Ik heb het aangezet" icon="mic" variant="light" onPress={begin} />
                  </View>
                ) : (
                  <Button label="Microfoon toestaan" icon="mic" onPress={begin} />
                )
              }
            />
          )}
        </View>

        {phase.name === 'result' && !passed && !failedForGood && phase.check.heard ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.heard}>
            <T variant="small">Ik hoorde: “{phase.check.heard}”</T>
          </Animated.View>
        ) : null}
      </ScrollView>

      {phase.name === 'result' && passed ? (
        <Animated.View entering={FadeInDown.duration(220)} style={[styles.sheet, { backgroundColor: C.greenSoft }]}>
          <View style={styles.sheetRow}>
            <Ionicons name="happy" size={40} color={C.green} />
            <T style={[styles.sheetTitle, { color: C.green }]}>{tries === 1 ? 'Goed gezegd!' : 'Nu is het goed!'}</T>
          </View>
          <Button label="Verder" iconRight="arrow-forward" onPress={() => finish(firstTry === true)} style={{ marginTop: 14 }} />
        </Animated.View>
      ) : phase.name === 'result' && failedForGood ? (
        <Animated.View entering={FadeInDown.duration(220)} style={[styles.sheet, { backgroundColor: C.redSoft }]}>
          <View style={styles.sheetRow}>
            <Ionicons name="refresh-circle" size={40} color={C.red} />
            <View style={{ flex: 1 }}>
              <T style={[styles.sheetTitle, { color: C.red }]}>Bijna!</T>
              <T variant="small">Zo zeg je het. Luister nog eens.</T>
            </View>
            <SpeakButton text={text} size={48} tone="white" />
          </View>
          <Button label="Verder" iconRight="arrow-forward" onPress={() => finish(false)} style={{ marginTop: 14 }} />
        </Animated.View>
      ) : phase.name === 'result' ? (
        <View style={[ex.footer, { flexDirection: 'column' }]}>
          <Button label="Nog een keer" icon="mic" onPress={() => setPhase({ name: 'idle' })} />
          <Button label="Nu niet" variant="secondary" onPress={() => finish(null)} accessibilityLabel="Deze oefening nu overslaan" />
        </View>
      ) : (
        <View style={ex.footer}>
          <Button
            label="Nu niet"
            variant="secondary"
            disabled={busy}
            onPress={() => {
              if (limitTimer.current) clearTimeout(limitTimer.current);
              if (phase.name === 'recording') void recording.stop();
              finish(null);
            }}
            style={{ flex: 1 }}
            accessibilityLabel="Ik kan nu niet praten. Deze oefening overslaan"
          />
        </View>
      )}
    </View>
  );
}

/** The sentence with each word green (heard) or red (missed), so people see exactly what to repeat. */
function ColoredWords({ words, big }: { words: { word: string; ok: boolean }[]; big: boolean }) {
  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.words}>
      {words.map((w, i) => (
        <T key={i} style={[big ? styles.wordBig : styles.wordSmall, { color: w.ok ? C.green : C.red }, !w.ok && styles.wordMissed]}>
          {w.word}
        </T>
      ))}
    </Animated.View>
  );
}

function Notice({ icon, title, text, action }: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string; action: React.ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.notice}>
      <Ionicons name={icon} size={40} color={C.amber} />
      <T style={styles.noticeTitle}>{title}</T>
      <T variant="small" style={{ textAlign: 'center' }}>
        {text}
      </T>
      <View style={{ alignSelf: 'stretch', marginTop: 14 }}>{action}</View>
    </Animated.View>
  );
}

/** Big round button. While recording it turns red and a ring pulses around it. */
function MicButton({ onPress, recording, waiting, caption }: { onPress?: () => void; recording?: boolean; waiting?: boolean; caption: string }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (recording) {
      pulse.set(0);
      pulse.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false));
    } else {
      cancelAnimation(pulse);
      pulse.set(0);
    }
  }, [recording, pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.35 * (1 - pulse.get()), transform: [{ scale: 1 + pulse.get() * 0.7 }] }));

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={styles.micWrap}>
        {recording ? <Animated.View pointerEvents="none" style={[styles.ring, ring]} /> : null}
        <Press
          onPress={onPress}
          scaleTo={0.94}
          accessibilityLabel={recording ? 'Stop met opnemen' : 'Begin met opnemen'}
          disabled={waiting}
          style={[styles.mic, { backgroundColor: recording ? C.red : C.green, opacity: waiting ? 0.55 : 1 }]}
        >
          <Ionicons name={recording ? 'stop' : 'mic'} size={recording ? 38 : 46} color={C.white} />
        </Press>
      </View>
      <T style={styles.caption}>{caption}</T>
    </View>
  );
}

// ------------------------------------------------------------ self-rated fallback

/**
 * Used when the server has no speech service: listen, say it out loud, and
 * judge yourself. Skipping is fine, and a skip never counts as a mistake.
 */
function SelfRatedSpeak({ step, item, onDone }: ExerciseProps<Step>) {
  const word = item(step.wordId);
  const sentence = word.exampleNl ?? word.dutch;
  const [phase, setPhase] = useState<'say' | 'rate'>('say');
  useAutoSpeak(sentence);
  // The server ignores self-rated speaking for the hidden rating, so this is only for the worker's own feel.
  const finish = (correct: boolean | null) => onDone([{ wordId: word.id, correct, kind: 'speak' }]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ex.body}>
        <T variant="heading">{phase === 'say' ? 'Zeg het hardop.' : 'Hoe ging het?'}</T>
        <T variant="small" style={{ marginTop: 2 }}>
          {phase === 'say' ? 'Luister eerst. Zeg de zin daarna zelf.' : 'Wees eerlijk. Dan oefen je precies wat je nodig hebt.'}
        </T>

        <View style={styles.card}>
          <T variant="label">Nederlands</T>
          <T style={styles.sentence}>{sentence}</T>
          <View style={styles.listen}>
            <SpeakButton text={sentence} size={60} label="Luister naar de zin" />
            <Button label="Langzaam" icon="walk" variant="light" onPress={() => speak(sentence, { slower: true })} style={{ flex: 1, minHeight: 60 }} accessibilityLabel="Luister langzaam" />
          </View>
          {word.translation && (
            <View style={styles.translation}>
              <View style={styles.badge}>
                <T style={styles.badgeText}>{word.translation.language.toUpperCase()}</T>
              </View>
              <T style={styles.translationText}>{word.translation.text}</T>
            </View>
          )}
        </View>

        {phase === 'say' ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.stage}>
            <Ionicons name="chatbubble-ellipses" size={44} color={C.green} />
            <T style={{ textAlign: 'center', marginTop: 8, color: C.muted }}>Zeg de zin nu hardop.</T>
          </Animated.View>
        ) : null}
      </ScrollView>

      {phase === 'say' ? (
        <View style={ex.footer}>
          <Button label="Nu niet" variant="secondary" onPress={() => finish(null)} style={{ flex: 1, paddingHorizontal: 12 }} accessibilityLabel="Deze oefening nu overslaan" />
          <Button label="Ik zei het" iconRight="arrow-forward" onPress={() => setPhase('rate')} style={{ flex: 1.4, paddingHorizontal: 12 }} />
        </View>
      ) : (
        <View style={[ex.footer, { flexDirection: 'column' }]}>
          <Button label="Goed" icon="happy-outline" onPress={() => finish(true)} />
          <Button label="Nog moeilijk" icon="sad-outline" variant="secondary" onPress={() => finish(false)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, backgroundColor: C.white, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 20, ...shadow },
  sentence: { fontFamily: F.display, fontSize: 30, lineHeight: 38, color: C.navy, marginTop: 6, letterSpacing: -0.4 },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  translation: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line },
  badge: { backgroundColor: C.canvas, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { fontFamily: F.bodyBold, fontSize: 13, color: C.muted },
  translationText: { fontFamily: F.bodyBold, fontSize: 22, lineHeight: 30, flex: 1, writingDirection: 'auto' },
  stage: { alignItems: 'center', marginTop: 28, minHeight: 150 },
  micWrap: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  mic: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', ...shadow },
  ring: { position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: C.red },
  caption: { fontFamily: F.bodyMedium, fontSize: 17, color: C.muted, marginTop: 12, textAlign: 'center' },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2, marginTop: 6 },
  wordBig: { fontFamily: F.display, fontSize: 40, lineHeight: 48, letterSpacing: -0.4 },
  wordSmall: { fontFamily: F.display, fontSize: 30, lineHeight: 38, letterSpacing: -0.4 },
  wordMissed: { textDecorationLine: 'underline' },
  heard: { marginTop: 14, alignItems: 'center' },
  notice: { alignItems: 'center', backgroundColor: C.amberSoft, borderRadius: 20, padding: 20, alignSelf: 'stretch' },
  noticeTitle: { fontFamily: F.display, fontSize: 21, marginTop: 8, textAlign: 'center' },
  sheet: { paddingHorizontal: S.gutter, paddingTop: 16, paddingBottom: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetTitle: { fontFamily: F.display, fontSize: 24 },
});
