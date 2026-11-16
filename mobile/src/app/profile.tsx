import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Press, T } from '@/components/ui';
import { C, F, S } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { getSpeechRate, setSpeechRate, speak } from '@/lib/speech';

const SPEEDS = [
  { label: 'Traag', value: 0.6, icon: 'walk' as const },
  { label: 'Normaal', value: 0.8, icon: 'bicycle' as const },
  { label: 'Snel', value: 1, icon: 'car-sport' as const },
];

export default function Profile() {
  const { name, signOut } = useAuth();
  const [rate, setRate] = useState(getSpeechRate());

  function confirmSignOut() {
    const message = 'Om terug in te loggen heb je een nieuwe code nodig van je werk.';
    if (Platform.OS === 'web') {
      if (window.confirm(`Uitloggen?\n\n${message}`)) signOut();
      return;
    }
    Alert.alert('Uitloggen?', message, [
      { text: 'Nee, blijf ingelogd', style: 'cancel' },
      { text: 'Uitloggen', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <T variant="title">Mijn profiel</T>
          <Press onPress={() => router.back()} style={styles.close} accessibilityLabel="Sluiten">
            <Ionicons name="close" size={30} color={C.ink} />
          </Press>
        </View>

        <Card style={styles.me}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={34} color={C.green} />
          </View>
          <T variant="heading">{name}</T>
        </Card>

        <T variant="heading" style={{ marginTop: 28 }}>
          Snelheid van de stem
        </T>
        <T variant="small" style={{ marginTop: 4, marginBottom: 12 }}>
          Te snel? Kies traag.
        </T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {SPEEDS.map((s) => {
            const active = Math.abs(rate - s.value) < 0.01;
            return (
              <Press
                key={s.label}
                onPress={() => {
                  setRate(s.value);
                  setSpeechRate(s.value);
                  speak('Goedemorgen, collega.');
                }}
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Stem ${s.label}`}
                style={[styles.speed, active && styles.speedActive]}
              >
                <Ionicons name={s.icon} size={28} color={active ? C.green : C.muted} />
                <T style={[styles.speedText, active && { color: C.green }]}>{s.label}</T>
              </Press>
            );
          })}
        </View>

        <Button label="Uitloggen" icon="log-out-outline" variant="danger" onPress={confirmSignOut} style={{ marginTop: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  content: { padding: S.gutter },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  close: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line },
  me: { padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' },
  speed: { flex: 1, minHeight: 84, borderRadius: 18, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', gap: 4 },
  speedActive: { borderColor: C.green, backgroundColor: C.greenWash },
  speedText: { fontFamily: F.bodyBold, fontSize: 16, color: C.muted },
});
