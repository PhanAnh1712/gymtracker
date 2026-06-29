import React, { useRef } from 'react';
import { View, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { Spacing, Radius } from '@/constants/design';
import { Trash2, RefreshCw, PencilLine } from 'lucide-react-native';

interface SwipeableRowProps {
  children: React.ReactNode;
  onSwap: () => void;
  onRemove: () => void;
  onEdit?: () => void;
  swapLabel?: string;
  removeLabel?: string;
  editLabel?: string;
}

export default function SwipeableRow({
  children,
  onSwap,
  onRemove,
  onEdit,
  swapLabel = 'Thay thế',
  removeLabel = 'Xóa',
  editLabel = 'Sửa'
}: SwipeableRowProps) {
  const swipeableRef = useRef<Swipeable>(null);

  const renderRightActions = (
    progress: Animated.AnimatedInterpolation<number>,
    dragX: Animated.AnimatedInterpolation<number>
  ) => {
    const totalWidth = onEdit ? 222 : 150;
    
    // Trượt động các nút theo tay vuốt
    const transX = dragX.interpolate({
      inputRange: [-totalWidth, 0],
      outputRange: [0, totalWidth],
      extrapolate: 'clamp',
    });

    // Hiệu ứng scale nhẹ cho nội dung nút bấm
    const scale = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0.6, 1],
      extrapolate: 'clamp',
    });

    // Hiệu ứng fade in cho nội dung nút bấm
    const opacity = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    });

    return (
      <Animated.View style={[styles.rightActions, { width: totalWidth, transform: [{ translateX: transX }] }]}>
        {onEdit && (
          <TouchableOpacity
            style={[styles.actionBtn, styles.editBtn]}
            onPress={() => {
              swipeableRef.current?.close();
              onEdit();
            }}
            activeOpacity={0.7}
          >
            <Animated.View style={[styles.btnContent, { transform: [{ scale }], opacity }]}>
              <PencilLine size={18} color="#FFFFFF" strokeWidth={2.2} />
              <Animated.Text style={styles.actionText}>{editLabel}</Animated.Text>
            </Animated.View>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.actionBtn, styles.swapBtn]}
          onPress={() => {
            swipeableRef.current?.close();
            onSwap();
          }}
          activeOpacity={0.7}
        >
          <Animated.View style={[styles.btnContent, { transform: [{ scale }], opacity }]}>
            <RefreshCw size={18} color="#FFFFFF" strokeWidth={2.2} />
            <Animated.Text style={styles.actionText}>{swapLabel}</Animated.Text>
          </Animated.View>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionBtn, styles.removeBtn]}
          onPress={() => {
            swipeableRef.current?.close();
            onRemove();
          }}
          activeOpacity={0.7}
        >
          <Animated.View style={[styles.btnContent, { transform: [{ scale }], opacity }]}>
            <Trash2 size={18} color="#EF4444" strokeWidth={2.2} />
            <Animated.Text style={[styles.actionText, styles.removeText]}>{removeLabel}</Animated.Text>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <Swipeable
      ref={swipeableRef}
      friction={1.5}
      overshootRight={false}
      rightThreshold={40}
      renderRightActions={renderRightActions}
      containerStyle={styles.swipeContainer}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    borderRadius: Radius.card - 4,
    marginBottom: Spacing.md,
    backgroundColor: '#181818', // Đục hoàn toàn — che nội dung bên dưới khi chưa vuốt
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 4,
    paddingRight: 4,
    gap: 8,
  },
  actionBtn: {
    width: 65,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radius.card - 8,
  },
  btnContent: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
  editBtn: {
    backgroundColor: '#242F41', // Steel blue sành điệu
  },
  swapBtn: {
    backgroundColor: '#333336', // Màu xám đậm premium
  },
  removeBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)', // Đỏ nhạt overlay
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 6,
    letterSpacing: 0.3,
  },
  removeText: {
    color: '#EF4444',
  }
});
