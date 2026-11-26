import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Flame } from 'lucide-react-native';

export default function SafeLottieView(props: any) {
  const { style } = props;
  const flatStyle = StyleSheet.flatten(style) || {};
  const width = flatStyle.width || 24;
  const height = flatStyle.height || 24;
  const size = Math.min(width, height) * 0.9;

  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center' }, style]}>
      <Flame size={size} color="#FF6B00" fill="#FF8C00" />
    </View>
  );
}
