import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Message } from '@/components/ui';
import { C, S } from '@/constants/theme';

/** Scrollable screen with pull-to-refresh and friendly error/loading states. */
export function Screen({
  children,
  loading,
  error,
  onRetry,
  refreshing = false,
  onRefresh,
}: {
  children: ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {error && loading ? (
        <Message
          title="Dat lukte niet"
          text={error}
          action={onRetry && <Button label="Opnieuw proberen" icon="refresh" onPress={onRetry} />}
        />
      ) : loading ? (
        <View style={styles.skeletonWrap}>
          <View style={[styles.skeleton, { height: 36, width: '60%' }]} />
          <View style={[styles.skeleton, { height: 200, marginTop: 20 }]} />
          <View style={[styles.skeleton, { height: 90, marginTop: 16 }]} />
          <View style={[styles.skeleton, { height: 90, marginTop: 12 }]} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.green} /> : undefined}
        >
          {children}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  content: { padding: S.gutter, paddingBottom: 40, gap: 0 },
  skeletonWrap: { padding: S.gutter },
  skeleton: { backgroundColor: '#E6ECEA', borderRadius: 16 },
});
