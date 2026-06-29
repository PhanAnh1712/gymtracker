import React, { useEffect } from 'react';
import { StyleSheet, ViewStyle, View } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  Easing, 
  cancelAnimation 
} from 'react-native-reanimated';
import { useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';

interface ScreenTransitionProps {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  preset?: 'fade' | 'spring';
}

export default function ScreenTransition({ children, style }: ScreenTransitionProps) {
  const isFocused = useIsFocused();
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.97);

  useEffect(() => {
    if (isFocused) {
      cancelAnimation(opacity);
      cancelAnimation(scale);
      // Fade in + scale up nhanh, dứt khoát và mượt mà trong 120ms
      opacity.value = withTiming(1, { 
        duration: 120, 
        easing: Easing.out(Easing.quad) 
      });
      scale.value = withTiming(1, { 
        duration: 120, 
        easing: Easing.out(Easing.quad) 
      });
    } else {
      cancelAnimation(opacity);
      cancelAnimation(scale);
      // Khi mất focus, ẩn ngay lập tức để không lưu bóng ma sang tab khác
      opacity.value = 0;
      scale.value = 0.97;
    }
  }, [isFocused]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
      transform: [{ scale: scale.value }],
    };
  });

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#2E2E2E', '#000000']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 0.4 }}
        style={StyleSheet.absoluteFillObject}
      />
      <Animated.View style={[styles.innerContent, style, animatedStyle]}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  innerContent: {
    flex: 1,
  },
});
