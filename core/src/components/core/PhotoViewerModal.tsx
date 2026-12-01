import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Dimensions,
  ScrollView,
  Platform,
  SafeAreaView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, ZoomIn, Easing } from 'react-native-reanimated';
import { X, Camera, ExternalLink, Trash2 } from 'lucide-react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface PhotoViewerModalProps {
  visible: boolean;
  uri: string | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onChangePhoto?: () => void;
  onViewWorkout?: () => void;
  onDeletePhoto?: () => void;
  language?: 'vi' | 'en';
}

/**
 * Fullscreen Obsidian photo viewer with smooth fade/zoom entrance,
 * pinch-to-zoom on iOS, and quick actions for workout memory photos.
 */
export default function PhotoViewerModal({
  visible,
  uri,
  title,
  subtitle,
  onClose,
  onChangePhoto,
  onViewWorkout,
  onDeletePhoto,
  language = 'vi',
}: PhotoViewerModalProps) {
  const [chromeVisible, setChromeVisible] = useState(true);

  useEffect(() => {
    if (visible) {
      setChromeVisible(true);
    }
  }, [visible, uri]);

  if (!uri) return null;

  const hasActions = Boolean(onChangePhoto || onViewWorkout || onDeletePhoto);

  return (
    <Modal
      visible={visible && !!uri}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View entering={FadeIn.duration(200)} style={styles.backdrop}>
        {/* Main Zoomable Photo Stage */}
        {Platform.OS === 'ios' ? (
          <ScrollView
            style={styles.scrollStage}
            contentContainerStyle={styles.scrollStageContent}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            bouncesZoom
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setChromeVisible((prev) => !prev)}
              style={styles.imageTouchTarget}
            >
              <Animated.View
                entering={ZoomIn.duration(220).easing(Easing.out(Easing.cubic))}
                style={styles.imageWrapper}
              >
                <Image
                  source={{ uri }}
                  style={styles.fullImage}
                  resizeMode="contain"
                />
              </Animated.View>
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setChromeVisible((prev) => !prev)}
            style={[styles.scrollStageContent, { flex: 1 }]}
          >
            <Animated.View
              entering={ZoomIn.duration(220).easing(Easing.out(Easing.cubic))}
              style={styles.imageWrapper}
            >
              <Image
                source={{ uri }}
                style={styles.fullImage}
                resizeMode="contain"
              />
            </Animated.View>
          </TouchableOpacity>
        )}

        {/* Top Chrome Bar */}
        {chromeVisible && (
          <LinearGradient
            colors={['rgba(5, 5, 6, 0.88)', 'rgba(5, 5, 6, 0.45)', 'transparent']}
            style={styles.topGradient}
            pointerEvents="box-none"
          >
            <SafeAreaView style={styles.topBar} pointerEvents="box-none">
              <View style={styles.titleBlock}>
                {!!title && (
                  <Text style={styles.titleText} numberOfLines={1}>
                    {title}
                  </Text>
                )}
                {!!subtitle && (
                  <Text style={styles.subtitleText} numberOfLines={1}>
                    {subtitle}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onClose}
                activeOpacity={0.75}
              >
                <X size={20} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            </SafeAreaView>
          </LinearGradient>
        )}

        {/* Bottom Action Bar */}
        {chromeVisible && hasActions && (
          <LinearGradient
            colors={['transparent', 'rgba(5, 5, 6, 0.65)', 'rgba(5, 5, 6, 0.94)']}
            style={styles.bottomGradient}
            pointerEvents="box-none"
          >
            <SafeAreaView style={styles.bottomBar} pointerEvents="box-none">
              <View style={styles.actionRow}>
                {onChangePhoto && (
                  <TouchableOpacity
                    style={styles.glassPill}
                    onPress={onChangePhoto}
                    activeOpacity={0.8}
                  >
                    <Camera size={15} color="#FFFFFF" />
                    <Text style={styles.glassPillText}>
                      {language === 'vi' ? 'Đổi ảnh' : 'Change'}
                    </Text>
                  </TouchableOpacity>
                )}
                {onViewWorkout && (
                  <TouchableOpacity
                    style={[styles.glassPill, styles.primaryPill]}
                    onPress={onViewWorkout}
                    activeOpacity={0.8}
                  >
                    <ExternalLink size={15} color="#050506" />
                    <Text style={[styles.glassPillText, { color: '#050506' }]}>
                      {language === 'vi' ? 'Xem buổi tập' : 'View Workout'}
                    </Text>
                  </TouchableOpacity>
                )}
                {onDeletePhoto && (
                  <TouchableOpacity
                    style={[styles.glassPill, styles.dangerPill]}
                    onPress={onDeletePhoto}
                    activeOpacity={0.8}
                  >
                    <Trash2 size={15} color="#FF453A" />
                    <Text style={[styles.glassPillText, { color: '#FF453A' }]}>
                      {language === 'vi' ? 'Xóa' : 'Delete'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </SafeAreaView>
          </LinearGradient>
        )}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#050506',
  },
  scrollStage: {
    flex: 1,
  },
  scrollStageContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageTouchTarget: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageWrapper: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.78,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.78,
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: Platform.OS === 'android' ? 28 : 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  titleBlock: {
    flex: 1,
  },
  titleText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitleText: {
    color: '#A1A1AA',
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: Platform.OS === 'android' ? 24 : 14,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 9999,
    backgroundColor: 'rgba(24, 24, 27, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  primaryPill: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  dangerPill: {
    backgroundColor: 'rgba(255, 69, 58, 0.12)',
    borderColor: 'rgba(255, 69, 58, 0.28)',
  },
  glassPillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
