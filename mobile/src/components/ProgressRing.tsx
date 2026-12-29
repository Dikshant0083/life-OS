import React from 'react';
import { StyleSheet, View } from 'react-native';

const SIZE = 74;
const WIDTH = 7;

interface Props {
  percent: number;
  color: string;
  track: string;
  children: React.ReactNode;
}

/** Two clipped half rings that turn into view, so no drawing library is needed. */
export function ProgressRing({ percent, color, track, children }: Props) {
  const degrees = Math.min(100, Math.max(0, percent)) * 3.6;
  const half = (side: 'left' | 'right', shown: number) => (
    <View style={[styles.half, side === 'right' ? { right: 0 } : { left: 0 }]}>
      <View style={[styles.full, side === 'right' ? { right: 0 } : { left: 0 }, { transform: [{ rotate: `${shown - 180}deg` }] }]}>
        <View style={[styles.half, { right: 0 }]}>
          <View style={[styles.full, styles.ring, { right: 0, borderColor: color }]} />
        </View>
      </View>
    </View>
  );
  return (
    <View style={styles.box}>
      <View style={[styles.full, styles.ring, { borderColor: track }]} />
      {degrees > 0 && half('right', Math.min(180, degrees))}
      {degrees > 180 && half('left', degrees)}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  full: { position: 'absolute', width: SIZE, height: SIZE },
  half: { position: 'absolute', width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  ring: { borderRadius: SIZE / 2, borderWidth: WIDTH },
});
