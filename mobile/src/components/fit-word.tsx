import { useMemo, useState } from 'react';
import { Text, View, type StyleProp, type TextStyle } from 'react-native';

import { C, F } from '@/constants/theme';
import { splitWord } from '@/lib/word-split';

/**
 * Shows a Dutch word on ONE line, never cut off and never broken in a random
 * place. If it doesn't fit, the font shrinks a little. Only when it would get
 * too small (a really long word) is it split in two at a natural point:
 * "veiligheids-" / "schoenen".
 */
export function FitWord({
  text,
  syllables,
  size,
  font = F.display,
  color = C.ink,
  align = 'left',
  minScale = 0.7,
  style,
}: {
  text: string;
  syllables?: string | null;
  size: number;
  font?: string;
  color?: string;
  align?: 'left' | 'center';
  /** Below this fraction of `size`, split instead of shrinking further. */
  minScale?: number;
  style?: StyleProp<TextStyle>;
}) {
  const [width, setWidth] = useState(0);
  // Average glyph width as a fraction of the font size (bold fonts, lower case).
  const glyph = font.startsWith('Manrope') ? 0.62 : 0.58;

  const layout = useMemo(() => {
    if (!width) return null;
    const fitFor = (chars: number) => Math.min(size, width / (chars * glyph));
    const single = fitFor(text.length);
    if (single >= size * minScale) return { lines: [text], fontSize: single };
    const parts = splitWord(text, syllables);
    if (parts.length === 1) return { lines: parts, fontSize: single };
    return { lines: parts, fontSize: fitFor(Math.max(...parts.map((p) => p.length))) };
  }, [width, text, syllables, size, glyph, minScale]);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={text}
      style={{ alignSelf: 'stretch', minHeight: size * 1.1 }}
    >
      {layout?.lines.map((line, i) => (
        <Text
          key={i}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={[
            { fontFamily: font, color, fontSize: layout.fontSize, lineHeight: layout.fontSize * 1.18, textAlign: align },
            style,
          ]}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}
