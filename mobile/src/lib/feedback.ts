import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Small vibrations so people feel right/wrong without reading. */
const on = Platform.OS !== 'web';

export const feel = {
  tap: () => on && Haptics.selectionAsync().catch(() => {}),
  correct: () => on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  wrong: () => on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
};
