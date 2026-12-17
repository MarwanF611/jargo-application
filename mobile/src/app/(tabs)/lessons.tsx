import { View } from 'react-native';

import { LessonCard } from '@/components/lesson-card';
import { Screen } from '@/components/screen';
import { Card, Message, T } from '@/components/ui';
import { today } from '@/lib/api';
import type { Home } from '@/lib/types';
import { useScreenData } from '@/lib/use-data';

export default function LessonsScreen() {
  const { data, error, refresh, refreshing, reload } = useScreenData<Home>(`/api/worker/home?day=${today()}`, { cacheKey: 'home' });
  return (
    <Screen loading={!data} error={error} onRetry={reload} refreshing={refreshing} onRefresh={refresh}>
      <T variant="title">Lessen</T>
      <T variant="small" style={{ marginTop: 4, marginBottom: 20, fontSize: 17 }}>
        Kies een les en oefen de woorden.
      </T>
      {data && data.lessons.length === 0 ? (
        <Card>
          <Message icon="hourglass-outline" title="Nog geen lessen" text="Je werk zet binnenkort woorden klaar." />
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          {data?.lessons.map((l) => (
            <LessonCard key={l.id} lesson={l} />
          ))}
        </View>
      )}
    </Screen>
  );
}
