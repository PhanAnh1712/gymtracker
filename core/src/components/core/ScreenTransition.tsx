import React from 'react';
import { StyleSheet, StyleProp, ViewStyle, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface ScreenTransitionProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  preset?: 'fade' | 'spring';
  animateOnFocus?: boolean;
}

export default function ScreenTransition({ children, style }: ScreenTransitionProps) {
  return (
    <View style={[styles.root, style]}>
      {/* Static Volcanic Obsidian Background #050506 */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#050506' }]} />

      {/* Top Diffused Specular Light */}
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.01)', 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.35 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050506',
  },
  content: {
    flex: 1,
  },
});
