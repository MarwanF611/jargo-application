import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { FitWord } from '@/components/fit-word';
import { Screen } from '@/components/screen';
import { Card, IconBubble, Message, Press, T, type IconName } from '@/components/ui';
import { C, F } from '@/constants/theme';
import { today } from '@/lib/api';
import { speak } from '@/lib/speech';
import type { Stats } from '@/lib/types';
import { useScreenData } from '@/lib/use-data';

type Progress = {
  stats: Stats;
  words: { id: string; dutch: string; level: number; learned: boolean; imageUrl: string | null; translation: string | null }[];
};

const DAY = ['Z', 'M', 'D', 'W', 'D', 'V', 'Z'];
function dayLetter(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return DAY[new Date(y, m - 1, d).getDay()];
}

export default function ProgressScreen() {
  const { data, error, refresh, refreshing, reload } = useScreenData<Progress>(`/api/worker/progress?day=${today()}`, { cacheKey: 'progress' });
  const s = data?.stats;
  const max = Math.max(5, ...(s?.week.map((w) => w.minutes) ?? [0]));

  return (
    <Screen loading={!data} error={error} onRetry={reload} refreshing={refreshing} onRefresh={refresh}>
      {data && s && (
        <>
          <View style={styles.top}>
            <View style={styles.trophy}>
              <Ionicons name="trophy" size={40} color={C.amber} />
            </View>
            <T variant="title" style={{ textAlign: 'center', marginTop: 14 }}>
              {s.wordsLearned > 0 ? 'Goed bezig!' : 'Je bent gestart!'}
            </T>
            <T variant="small" style={{ textAlign: 'center', fontSize: 17, marginTop: 4 }}>
              Elke dag een beetje beter.
            </T>
          </View>

          <View style={styles.grid}>
            <Tile icon="checkmark-done" value={`${s.wordsLearned}`} label="woorden gekend" />
            <Tile icon="flame" value={`${s.streak}`} label="dagen op rij" tone="amber" />
            <Tile icon="time" value={`${s.minutesThisWeek}`} label="minuten deze week" />
            <Tile icon="pie-chart" value={`${s.percent}%`} label="van alle woorden" />
          </View>

          <Card style={{ padding: 18, marginTop: 16 }}>
            <T variant="heading">Deze week</T>
            <View style={styles.chart} accessibilityLabel={`Deze week ${s.minutesThisWeek} minuten geoefend`}>
              {s.week.map((d, i) => {
                const isToday = i === s.week.length - 1;
                return (
                  <View key={d.day} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.bar,
                          { height: `${Math.max(d.minutes > 0 ? 10 : 4, (d.minutes / max) * 100)}%` },
                          d.minutes > 0 ? { backgroundColor: isToday ? C.green : C.greenBright } : null,
                        ]}
                      />
                    </View>
                    <T style={[styles.barLabel, isToday && { color: C.ink }]}>{dayLetter(d.day)}</T>
                  </View>
                );
              })}
            </View>
          </Card>

          <T variant="heading" style={{ marginTop: 28, marginBottom: 4 }}>
            Jouw woorden
          </T>
          <T variant="small" style={{ marginBottom: 14 }}>
            Tik op een woord om het te horen.
          </T>
          {data.words.length === 0 ? (
            <Card>
              <Message icon="book-outline" title="Nog geen woorden" text="Start een les om je eerste woorden te leren." />
            </Card>
          ) : (
            <View style={styles.words}>
              {data.words.map((w) => (
                <Press key={w.id} onPress={() => speak(w.dutch)} style={styles.word} accessibilityLabel={`${w.dutch}. Tik om te luisteren.`}>
                  {w.imageUrl ? (
                    <Image source={w.imageUrl} style={styles.wordImage} contentFit="cover" />
                  ) : (
                    <View style={[styles.wordImage, { alignItems: 'center', justifyContent: 'center' }]}>
                      <Ionicons name="image-outline" size={28} color={C.muted} />
                    </View>
                  )}
                  <View style={{ padding: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ flex: 1 }}>
                        <FitWord text={w.dutch} size={17} font={F.bodyBold} />
                      </View>
                      {w.learned && <Ionicons name="checkmark-circle" size={18} color={C.green} />}
                    </View>
                    {w.translation && (
                      <T variant="small" numberOfLines={1} style={{ writingDirection: 'auto' }}>
                        {w.translation}
                      </T>
                    )}
                    <Dots level={w.level} />
                  </View>
                </Press>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function Tile({ icon, value, label, tone = 'green' }: { icon: IconName; value: string; label: string; tone?: 'green' | 'amber' }) {
  return (
    <Card style={styles.tile}>
      <IconBubble name={icon} size={40} color={tone === 'amber' ? C.amber : C.green} bg={tone === 'amber' ? C.amberSoft : C.greenWash} />
      <T style={styles.tileValue}>{value}</T>
      <T variant="small">{label}</T>
    </Card>
  );
}

/** 3 dots = how well you know a word. */
function Dots({ level }: { level: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginTop: 6 }} accessibilityLabel={`Niveau ${level} van 3`}>
      {[1, 2, 3].map((i) => (
        <View key={i} style={{ width: 18, height: 6, borderRadius: 3, backgroundColor: i <= level ? C.green : C.line }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', marginTop: 8, marginBottom: 20 },
  trophy: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.amberSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: C.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', padding: 16, gap: 4 },
  tileValue: { fontFamily: F.display, fontSize: 30, lineHeight: 36, color: C.navy, marginTop: 8 },
  chart: { flexDirection: 'row', gap: 8, height: 150, marginTop: 16 },
  barCol: { flex: 1, alignItems: 'center', gap: 8 },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 8, backgroundColor: C.line },
  barLabel: { fontFamily: F.bodyBold, fontSize: 14, color: C.muted },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  word: { flexBasis: '47%', flexGrow: 1, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  wordImage: { width: '100%', aspectRatio: 4 / 3, backgroundColor: C.greenWash },
  wordText: { fontFamily: F.bodyBold, fontSize: 17, flexShrink: 1 },
});
