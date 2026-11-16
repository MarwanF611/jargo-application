import { StyleSheet, View } from 'react-native';
import { T } from '@/components/ui';
import { C, F } from '@/constants/theme';

/** Simplified Jargo mark (green J-shape on a rounded tile) + wordmark. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Jargo">
      <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3 }]}>
        <T style={[styles.j, { fontSize: size * 0.58, lineHeight: size * 0.7 }]}>J</T>
      </View>
      <T style={styles.word}>Jargo</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tile: { backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-4deg' }] },
  j: { fontFamily: F.display, color: C.white },
  word: { fontFamily: F.display, fontSize: 24, color: C.navy, letterSpacing: -0.5 },
});
