import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Avatar } from '@/components/ui/Avatar';
import { Motion } from '@/constants/motion';
import { Radius } from '@/constants/theme';
import { QrCode } from '@/features/kyc/components/QrCode';
import { Feedback } from '@/lib/haptics';

/** Big enough for another phone to read a profile link, small enough to keep the counts beside it. */
const QR_SIZE = 120;

interface FlipAvatarProps {
  name: string;
  uri?: string;
  size: number;
  /** What the QR code opens. */
  link: string;
  /** Sits on the photo, hidden while the code shows. */
  children?: React.ReactNode;
}

/** A profile photo that turns over to a QR code of the profile's link, and back. */
export function FlipAvatar({ name, uri, size, link, children }: FlipAvatarProps) {
  const [flipped, setFlipped] = useState(false);
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);

  const flip = () => {
    Feedback.tap();
    const next = !flipped;
    setFlipped(next);
    turn.value = withTiming(next ? 1 : 0, { duration: reduced ? 0 : Motion.duration.slow, easing: Motion.easing.standard });
  };

  const box = useAnimatedStyle(() => {
    const side = interpolate(turn.value, [0, 1], [size, QR_SIZE]);
    return { width: side, height: side };
  });
  // Opacity swaps the faces at the halfway point, where both are edge on; Android ignores backfaceVisibility at times.
  const front = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ perspective: 800 }, { rotateY: `${turn.value * 180}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 0 : 1, transform: [{ perspective: 800 }, { rotateY: `${turn.value * 180 - 180}deg` }] }));

  return (
    <Animated.View style={box}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={flipped ? `QR code for ${name}’s profile` : `${name}’s profile photo`}
        accessibilityHint={flipped ? 'Turns back to the photo' : 'Turns over to a QR code of the profile'}
        onPress={flip}
        style={StyleSheet.absoluteFill}
      >
        <Animated.View style={[styles.face, front]}>
          <Avatar name={name} uri={uri} size={size} />
        </Animated.View>
        <Animated.View style={[styles.face, back]}>
          <View style={styles.code}>
            <QrCode value={link} size={QR_SIZE} label={`QR code for ${name}’s profile`} />
          </View>
        </Animated.View>
      </Pressable>
      {flipped ? null : children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  face: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  code: { borderRadius: Radius.md, overflow: 'hidden' },
});
