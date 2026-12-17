import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';

import { C, F, S, shadow } from '@/constants/theme';
import { feel } from '@/lib/feedback';
import { speak } from '@/lib/speech';

export type IconName = ComponentProps<typeof Ionicons>['name'];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** Pressable that shrinks slightly while pressed, so it feels like it heard you. */
export function Press({
  style,
  children,
  scaleTo = 0.97,
  haptic = true,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPressIn={(e) => {
        scale.set(withTiming(scaleTo, { duration: 120, easing: EASE_OUT }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withTiming(1, { duration: 180, easing: EASE_OUT }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) feel.tap();
        onPress?.(e);
      }}
      style={[style, animated]}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
}

export function T({
  style,
  variant = 'body',
  ...props
}: TextProps & { variant?: 'title' | 'heading' | 'body' | 'bodyBold' | 'small' | 'label' }) {
  return <Text style={[styles.text, textVariants[variant], style]} {...props} />;
}

const textVariants: Record<string, TextStyle> = {
  title: { fontFamily: F.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: C.navy },
  heading: { fontFamily: F.display, fontSize: 21, lineHeight: 27, letterSpacing: -0.3, color: C.ink },
  body: { fontFamily: F.body, fontSize: 18, lineHeight: 26 },
  bodyBold: { fontFamily: F.bodyBold, fontSize: 18, lineHeight: 26 },
  small: { fontFamily: F.bodyMedium, fontSize: 15, lineHeight: 21, color: C.muted },
  label: { fontFamily: F.bodyBold, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase', color: C.green },
};

/** Big, full-width button. One primary action per screen. */
export function Button({
  label,
  icon,
  iconRight,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  style,
  accessibilityLabel,
}: {
  label: string;
  icon?: IconName;
  iconRight?: IconName;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'light' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const colors = {
    primary: { bg: C.green, fg: C.white, border: C.green },
    secondary: { bg: C.white, fg: C.ink, border: C.line },
    light: { bg: C.greenSoft, fg: C.navy, border: C.greenSoft },
    danger: { bg: C.redSoft, fg: C.red, border: C.redSoft },
  }[variant];
  return (
    <Press
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || loading }}
      style={[
        styles.button,
        { backgroundColor: colors.bg, borderColor: colors.border, opacity: disabled ? 0.5 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={24} color={colors.fg} />}
          <Text style={[styles.buttonText, { color: colors.fg }]} numberOfLines={1}>
            {label}
          </Text>
          {iconRight && <Ionicons name={iconRight} size={24} color={colors.fg} />}
        </>
      )}
    </Press>
  );
}

/** Round speaker button. Always visible next to Dutch text. */
export function SpeakButton({
  text,
  size = 56,
  tone = 'green',
  label,
}: {
  text: string;
  size?: number;
  tone?: 'green' | 'soft' | 'white';
  label?: string;
}) {
  const [speaking, setSpeaking] = useState(false);
  const bg = tone === 'green' ? C.green : tone === 'soft' ? C.greenSoft : C.white;
  const fg = tone === 'green' ? C.white : C.green;
  return (
    <Press
      scaleTo={0.92}
      accessibilityLabel={label ?? `Luister: ${text}`}
      onPress={() => {
        setSpeaking(true);
        speak(text, { onDone: () => setSpeaking(false) });
      }}
      style={[styles.speak, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}
      hitSlop={8}
    >
      <Ionicons name={speaking ? 'volume-high' : 'volume-medium'} size={size * 0.46} color={fg} />
    </Press>
  );
}

export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ProgressBar({ value, color = C.greenBright, track = '#E2EAE7', height = 10 }: { value: number; color?: string; track?: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View
      style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
    >
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

export function IconBubble({ name, color = C.green, bg = C.greenWash, size = 48 }: { name: IconName; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

export function Message({ icon = 'cloud-offline-outline', title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={styles.message}>
      <IconBubble name={icon} size={64} />
      <T variant="heading" style={{ textAlign: 'center', marginTop: 16 }}>
        {title}
      </T>
      {text && (
        <T variant="small" style={{ textAlign: 'center', marginTop: 6 }}>
          {text}
        </T>
      )}
      {action && <View style={{ marginTop: 20, alignSelf: 'stretch' }}>{action}</View>}
    </View>
  );
}

export const LESSON_ICONS: Record<string, IconName> = {
  book: 'book',
  shield: 'shield-checkmark',
  truck: 'car',
  wrench: 'construct',
  users: 'people',
  box: 'cube',
  broom: 'sparkles',
  clipboard: 'clipboard',
  alert: 'warning',
  heart: 'heart',
  utensils: 'restaurant',
  hardhat: 'hammer',
  factory: 'business',
};

const styles = StyleSheet.create({
  text: { color: C.ink },
  button: {
    minHeight: S.tap + 4,
    borderRadius: 18,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  buttonText: { fontFamily: F.bodyBold, fontSize: 19 },
  speak: { alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.white, borderRadius: S.radius, borderWidth: 1, borderColor: C.line, ...shadow },
  message: { alignItems: 'center', padding: 32 },
});
