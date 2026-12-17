import { Ionicons } from '@expo/vector-icons';
import { Link, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { LessonCard } from '@/components/lesson-card';
import { Logo } from '@/components/logo';
import { Screen } from '@/components/screen';
import { Button, Card, Message, Press, ProgressBar, T } from '@/components/ui';
import { C, F } from '@/constants/theme';
import { today } from '@/lib/api';
import { preloadImages, prefetchLesson } from '@/lib/prefetch';
import type { Home } from '@/lib/types';
import { useScreenData } from '@/lib/use-data';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Goedemorgen';
  if (h < 18) return 'Goedemiddag';
  return 'Goedenavond';
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

/** Get the next lesson and the lesson pictures ready, so tapping feels instant. */
function warmUp(home: Home) {
  if (home.nextLessonId) prefetchLesson(home.nextLessonId);
  preloadImages(home.lessons.map((l) => l.imageUrl));
}

export default function HomeScreen() {
  const { data, error, refresh, refreshing, reload } = useScreenData<Home>(`/api/worker/home?day=${today()}`, {
    cacheKey: 'home',
    onData: warmUp,
  });
  const next = data?.lessons.find((l) => l.id === data.nextLessonId);
  const firstName = data?.worker.name.split(' ')[0] ?? '';

  return (
    <Screen loading={!data} error={error} onRetry={reload} refreshing={refreshing} onRefresh={refresh}>
      {data && (
        <>
          <View style={styles.header}>
            <Logo size={36} />
            <Link href="/profile" asChild>
              <Press style={styles.avatar} accessibilityLabel="Mijn profiel">
                <T style={styles.avatarText}>{initials(data.worker.name)}</T>
              </Press>
            </Link>
          </View>

          <Animated.View entering={FadeInDown.duration(300)}>
            <T variant="small" style={{ fontSize: 18 }}>
              {greeting()},
            </T>
            <T variant="title" style={{ fontSize: 34, lineHeight: 40 }}>
              {firstName}!
            </T>
            {data.company ? (
              <View style={styles.company}>
                <Ionicons name="briefcase-outline" size={18} color={C.muted} />
                <T variant="small">{data.company}</T>
              </View>
            ) : null}
          </Animated.View>

          {next ? (
            <Animated.View entering={FadeInDown.duration(300).delay(60)} style={styles.hero}>
              <T variant="label" style={{ color: C.greenBright }}>
                {next.percent === 0 ? 'Begin hier' : next.percent >= 100 ? 'Herhalen' : 'Jouw volgende les'}
              </T>
              <T style={styles.heroTitle}>{next.title}</T>
              <T style={styles.heroSub}>
                {next.learned} van {next.total} woorden gekend
              </T>
              <View style={{ marginTop: 16 }}>
                <ProgressBar value={next.percent} track="rgba(255,255,255,0.18)" />
              </View>
              <Button
                label={next.percent === 0 ? 'Begin met leren' : 'Verder leren'}
                iconRight="arrow-forward"
                onPress={() => router.push(`/lesson/${next.id}`)}
                style={{ marginTop: 20 }}
              />
              <View style={styles.heroHint}>
                <Ionicons name="time-outline" size={16} color="rgba(255,255,255,0.7)" />
                <T style={styles.heroHintText}>Ongeveer 3 minuten</T>
              </View>
            </Animated.View>
          ) : (
            <Card style={{ marginTop: 24 }}>
              <Message
                icon="hourglass-outline"
                title="Nog geen lessen"
                text="Je werk zet binnenkort woorden klaar. Kom later terug."
              />
            </Card>
          )}

          <Animated.View entering={FadeInDown.duration(300).delay(120)}>
            <Card style={styles.today}>
              <View style={[styles.todayIcon, data.stats.practicedToday && { backgroundColor: C.greenSoft }]}>
                <Ionicons
                  name={data.stats.practicedToday ? 'checkmark-circle' : 'calendar-outline'}
                  size={30}
                  color={data.stats.practicedToday ? C.green : C.muted}
                />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="bodyBold">{data.stats.practicedToday ? 'Vandaag geoefend!' : 'Oefen vandaag'}</T>
                <T variant="small">
                  {data.stats.practicedToday ? 'Goed bezig. Tot morgen!' : 'Eén korte les is genoeg.'}
                </T>
              </View>
              {data.stats.streak > 0 && (
                <View style={styles.streak} accessibilityLabel={`${data.stats.streak} dagen op rij`}>
                  <Ionicons name="flame" size={20} color={C.amber} />
                  <T style={styles.streakText}>{data.stats.streak}</T>
                </View>
              )}
            </Card>
          </Animated.View>

          {data.lessons.length > 1 && (
            <View style={{ marginTop: 32 }}>
              <View style={styles.sectionHead}>
                <T variant="heading">Jouw lessen</T>
                <Link href="/lessons" asChild>
                  <Press style={styles.more} accessibilityLabel="Alle lessen bekijken">
                    <T style={styles.moreText}>Alles</T>
                    <Ionicons name="chevron-forward" size={18} color={C.green} />
                  </Press>
                </Link>
              </View>
              <View style={{ gap: 12 }}>
                {data.lessons
                  .filter((l) => l.id !== next?.id)
                  .slice(0, 3)
                  .map((l) => (
                    <LessonCard key={l.id} lesson={l} />
                  ))}
              </View>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: F.display, fontSize: 18, color: C.navy },
  company: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  hero: { marginTop: 24, backgroundColor: C.navy, borderRadius: 24, padding: 22 },
  heroTitle: { fontFamily: F.display, fontSize: 26, lineHeight: 32, color: C.white, marginTop: 8, letterSpacing: -0.4 },
  heroSub: { fontFamily: F.bodyMedium, fontSize: 17, color: 'rgba(255,255,255,0.78)', marginTop: 4 },
  heroHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  heroHintText: { fontFamily: F.bodyMedium, fontSize: 15, color: 'rgba(255,255,255,0.7)' },
  today: { marginTop: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  todayIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.canvas, alignItems: 'center', justifyContent: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.amberSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  streakText: { fontFamily: F.bodyBold, fontSize: 18, color: C.amber },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingHorizontal: 4 },
  moreText: { fontFamily: F.bodyBold, fontSize: 17, color: C.green },
});

