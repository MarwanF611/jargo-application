import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { IconBubble, LESSON_ICONS, Press, ProgressBar, T } from '@/components/ui';
import { C, S, shadow } from '@/constants/theme';
import { prefetchLesson } from '@/lib/prefetch';
import type { LessonSummary } from '@/lib/types';

/** A lesson as one big tappable row: picture, name, progress. */
export function LessonCard({ lesson }: { lesson: LessonSummary }) {
  const done = lesson.percent >= 100;
  return (
    <Press
      onPressIn={() => prefetchLesson(lesson.id)}
      onPress={() => router.push(`/lesson/${lesson.id}`)}
      accessibilityLabel={`${lesson.title}. ${lesson.learned} van ${lesson.total} woorden gekend. Tik om te oefenen.`}
      style={styles.card}
    >
      {lesson.imageUrl ? (
        <Image source={lesson.imageUrl} style={styles.image} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.image, styles.placeholder]}>
          <IconBubble name={LESSON_ICONS[lesson.icon] ?? 'book'} size={52} />
        </View>
      )}
      <View style={styles.body}>
        <T variant="bodyBold" numberOfLines={2} style={{ fontSize: 18, lineHeight: 23 }}>
          {lesson.title}
        </T>
        <T variant="small" style={{ marginTop: 2 }}>
          {lesson.learned} van {lesson.total} woorden
        </T>
        <View style={{ marginTop: 10 }}>
          <ProgressBar value={lesson.percent} height={8} />
        </View>
      </View>
      <View style={[styles.go, done && { backgroundColor: C.greenSoft }]}>
        <Ionicons name={done ? 'checkmark' : 'play'} size={22} color={done ? C.green : C.white} />
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    backgroundColor: C.white,
    borderRadius: S.radius,
    borderWidth: 1,
    borderColor: C.line,
    ...shadow,
  },
  image: { width: 84, height: 84, borderRadius: 16, backgroundColor: C.greenWash },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  go: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
});
