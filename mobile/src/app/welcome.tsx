import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Button, SpeakButton, T } from '@/components/ui';
import { C, F } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { feel } from '@/lib/feedback';

const LENGTH = 6;
// Same alphabet as the server: no letters/digits people mix up.
const ALLOWED = /[ACDEFGHJKMNPQRTUVWXY34679]/;

export default function Welcome() {
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  async function submit(value = code) {
    if (value.length !== LENGTH || loading) return;
    setLoading(true);
    setError(null);
    try {
      await signIn(value);
      feel.correct();
    } catch (e) {
      feel.wrong();
      shake.set(withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-6, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      ));
      setError(e instanceof Error ? e.message : 'Deze code klopt niet.');
      setLoading(false);
    }
  }

  function onChange(text: string) {
    // Forgiving input: lowercase, spaces and dashes are fine.
    const clean = text
      .toUpperCase()
      .split('')
      .filter((c) => ALLOWED.test(c) || /[A-Z0-9]/.test(c))
      .join('')
      .slice(0, LENGTH);
    setCode(clean);
    setError(null);
    if (clean.length === LENGTH) submit(clean);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Logo />

          <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: 40 }}>
            <View style={styles.titleRow}>
              <T variant="title" style={{ flex: 1 }}>
                Welkom!
              </T>
              <SpeakButton
                text="Welkom bij Jargo. Typ de code die je van je werk kreeg."
                label="Luister naar de uitleg"
                tone="soft"
                size={52}
              />
            </View>
            <T style={{ marginTop: 8, color: C.muted }}>Typ de code die je van je werk kreeg.</T>
          </Animated.View>

          <Animated.View style={[styles.boxes, shakeStyle]}>
            <Pressable
              style={styles.boxesRow}
              onPress={() => inputRef.current?.focus()}
              accessibilityLabel="Code invullen"
              accessibilityHint="Typ 6 tekens"
            >
              {Array.from({ length: LENGTH }, (_, i) => {
                const char = code[i];
                const active = i === code.length && !loading;
                return (
                  <View
                    key={i}
                    style={[
                      styles.box,
                      i === 2 && { marginRight: 14 },
                      char ? styles.boxFilled : null,
                      active ? styles.boxActive : null,
                      error ? styles.boxError : null,
                    ]}
                  >
                    <T style={styles.boxText}>{char ?? ''}</T>
                  </View>
                );
              })}
            </Pressable>
            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={onChange}
              autoFocus
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={LENGTH + 4}
              style={styles.hiddenInput}
              accessibilityLabel="Code"
              onSubmitEditing={() => submit()}
            />
          </Animated.View>

          {error && (
            <View style={styles.error} accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle" size={24} color={C.red} />
              <T style={{ color: C.red, flex: 1, fontFamily: F.bodyMedium }}>{error}</T>
            </View>
          )}

          <Button
            label="Start"
            iconRight="arrow-forward"
            onPress={() => submit()}
            loading={loading}
            disabled={code.length !== LENGTH}
            style={{ marginTop: 24 }}
          />

          <View style={styles.help}>
            <Ionicons name="help-circle-outline" size={26} color={C.muted} />
            <T variant="small" style={{ flex: 1 }}>
              Geen code? Vraag het aan je leidinggevende.
            </T>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  scroll: { padding: 24, paddingTop: 16, flexGrow: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  boxes: { marginTop: 32 },
  boxesRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  box: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 0.8,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.line,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: { borderColor: C.navySoft },
  boxActive: { borderColor: C.green, borderWidth: 3 },
  boxError: { borderColor: C.red },
  boxText: { fontFamily: F.display, fontSize: 28, lineHeight: 34, color: C.navy },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  error: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 18, padding: 14, borderRadius: 14, backgroundColor: C.redSoft },
  help: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 28, justifyContent: 'center' },
});
