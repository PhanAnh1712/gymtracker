import React, { useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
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
  const swipeableRef = useRef<SwipeableMethods>(null);

  const renderRightActions = () => {
    const totalWidth = onEdit ? 222 : 150;

    return (
      <View style={[styles.rightActions, { width: totalWidth }]}>
        {onEdit && (
          <TouchableOpacity
            style={[styles.actionBtn, styles.editBtn]}
            onPress={() => {
              swipeableRef.current?.close();
              onEdit();
            }}
            activeOpacity={0.7}
          >
            <View style={styles.btnContent}>
              <PencilLine size={18} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.actionText}>{editLabel}</Text>
            </View>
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
          <View style={styles.btnContent}>
            <RefreshCw size={18} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={styles.actionText}>{swapLabel}</Text>
          </View>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionBtn, styles.removeBtn]}
          onPress={() => {
            swipeableRef.current?.close();
            onRemove();
          }}
          activeOpacity={0.7}
        >
          <View style={styles.btnContent}>
            <Trash2 size={18} color="#EF4444" strokeWidth={2.2} />
            <Text style={[styles.actionText, styles.removeText]}>{removeLabel}</Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <Swipeable
      ref={swipeableRef}
      friction={1.5}
      overshootFriction={8}
      renderRightActions={renderRightActions}
      containerStyle={styles.swipeContainer}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    overflow: 'hidden',
    borderRadius: Radius.md,
    marginBottom: Spacing.xs,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'flex-end',
    height: '100%',
    paddingLeft: Spacing.xs,
  },
  actionBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 68,
    height: '100%',
    borderRadius: Radius.sm,
    marginLeft: 6,
  },
  editBtn: {
    backgroundColor: '#3B82F6',
  },
  swapBtn: {
    backgroundColor: '#8B5CF6',
  },
  removeBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  btnContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  removeText: {
    color: '#EF4444',
  },
});
