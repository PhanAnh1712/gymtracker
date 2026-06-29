import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/constants/theme';
import { Radius } from '@/constants/design';

interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: any;
}

export default function GlassSurface({ children, style }: GlassSurfaceProps) {
  return (
    <View style={[styles.outer, style]}>
      <View style={styles.inner}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: Radius.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    backgroundColor: Colors.glassBg,
  },
  blur: {
    flex: 1,
  },
  inner: {
    flex: 1,
    borderTopWidth: 1,
    borderTopColor: Colors.glassHighlight,
    padding: 20,
  },
});
