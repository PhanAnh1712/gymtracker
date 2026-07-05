import React, { useState } from "react";
import { View, Text, TouchableOpacity, useWindowDimensions, Platform, ScrollView, Modal } from "react-native";
import * as Haptics from "expo-haptics";
import Svg, { Path, Circle, Text as SvgText, G } from "react-native-svg";
import { bodyFront } from "./bodyFront";
import { bodyBack } from "./bodyBack";
import { bodyFemaleFront } from "./bodyFemaleFront";
import { bodyFemaleBack } from "./bodyFemaleBack";
import { SvgMaleWrapper } from "./SvgMaleWrapper";
import { SvgFemaleWrapper } from "./SvgFemaleWrapper";
import { Slug, ExtendedBodyPart, BodyPart } from "./types";

export type MuscleSetCount = { [key in Slug]?: number };
export type MuscleExerciseDetails = { name: string; sets: number }[];
export type MuscleExerciseMap = { [key in Slug]?: MuscleExerciseDetails };

interface MuscleMapProps {
  muscleSets?: MuscleSetCount;
  muscleExercises?: MuscleExerciseMap;
  gender?: "male" | "female";
  language?: "vi" | "en";
  timeframe?: "day" | "week" | "month";
}

interface AnchorPoint {
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  targetX: number;
  targetY: number;
  align: "left" | "right";
}

export const MuscleMap: React.FC<MuscleMapProps> = ({
  muscleSets = {},
  muscleExercises = {},
  gender = "male",
  language = "vi",
  timeframe = "day",
}) => {
  const [activeSide, setActiveSide] = useState<"front" | "back">("front");
  const [selectedMuscle, setSelectedMuscle] = useState<Slug | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const { width } = useWindowDimensions();

  // Color intensities: more sets = brighter glowing teal
  const colors = ["#144D49", "#00A896", "#00F5D4"];
  const defaultFill = "#1A1A1E"; // Sleek dark metallic carbon
  const border = "rgba(255, 255, 255, 0.06)";

  // Convert muscle set counts to color fills
  const getMuscleIntensityAndColor = (slug: Slug) => {
    const safeSets = muscleSets || {};
    const sets = safeSets[slug] || 0;
    if (sets === 0) return { intensity: 0, color: defaultFill };
    if (sets <= 5) return { intensity: 1, color: colors[0] };
    if (sets <= 12) return { intensity: 2, color: colors[1] };
    return { intensity: 3, color: colors[2] };
  };

  const isMuscleVisibleOnSide = (slug: Slug, side: "front" | "back"): boolean => {
    const frontMuscles: Slug[] = ["abs", "chest", "deltoids", "biceps", "forearm", "quadriceps", "tibialis", "adductors", "neck"];
    const backMuscles: Slug[] = ["trapezius", "upper-back", "lower-back", "triceps", "gluteal", "hamstring", "calves", "deltoids"];
    if (side === "front") return frontMuscles.includes(slug);
    return backMuscles.includes(slug);
  };

  const getMuscleAnchor = (slug: Slug, side: "front" | "back"): AnchorPoint | null => {
    const baseOffset = side === "back" ? 724 : 0;

    const anchors: Record<string, { x: number; y: number; align: "left" | "right" }> = {
      // Front side
      chest: { x: 300, y: 280, align: "left" },
      deltoids: { x: 500, y: 270, align: "right" },
      abs: { x: 362, y: 410, align: "left" },
      obliques: { x: 420, y: 400, align: "right" },
      biceps: { x: 190, y: 340, align: "left" },
      forearm: { x: 570, y: 460, align: "right" },
      quadriceps: { x: 290, y: 620, align: "left" },
      tibialis: { x: 300, y: 880, align: "left" },
      adductors: { x: 390, y: 620, align: "right" },
      neck: { x: 362, y: 190, align: "right" },

      // Back side
      trapezius: { x: 362, y: 220, align: "right" },
      "upper-back": { x: 300, y: 310, align: "left" },
      "lower-back": { x: 362, y: 430, align: "right" },
      triceps: { x: 190, y: 340, align: "left" },
      gluteal: { x: 300, y: 530, align: "left" },
      hamstring: { x: 434, y: 640, align: "right" },
      calves: { x: 290, y: 950, align: "left" },
    };

    const anchor = anchors[slug];
    if (!anchor) return null;

    const x = anchor.x + baseOffset;
    const y = anchor.y;
    const isLeft = anchor.align === "left";
    
    // Symmetrical HUD offsets outside the figure boundaries
    const labelX = isLeft ? baseOffset - 230 : baseOffset + 954;
    const targetX = isLeft ? baseOffset - 230 : baseOffset + 954;
    const targetY = y - 20;

    return {
      x,
      y,
      labelX,
      labelY: targetY,
      targetX,
      targetY,
      align: anchor.align,
    };
  };

  // Human-readable premium labels mapping
  const muscleLabelsVi: Record<Slug, string> = {
    abs: "Cơ bụng",
    adductors: "Khép đùi",
    ankles: "Cổ chân",
    biceps: "Tay trước",
    calves: "Bắp chuối",
    chest: "Cơ ngực",
    deltoids: "Cơ vai",
    feet: "Bàn chân",
    forearm: "Cẳng tay",
    gluteal: "Cơ mông",
    hamstring: "Đùi sau",
    hands: "Bàn tay",
    hair: "Tóc",
    head: "Đầu",
    knees: "Khớp gối",
    "lower-back": "Lưng dưới",
    neck: "Cơ cổ",
    obliques: "Liên sườn",
    quadriceps: "Đùi trước",
    tibialis: "Cẳng chân",
    trapezius: "Cầu vai",
    triceps: "Tay sau",
    "upper-back": "Lưng trên & Xô",
  };

  const muscleLabelsEn: Record<Slug, string> = {
    abs: "Abs",
    adductors: "Adductors",
    ankles: "Ankles",
    biceps: "Biceps",
    calves: "Calves",
    chest: "Chest",
    deltoids: "Shoulders",
    feet: "Feet",
    forearm: "Forearms",
    gluteal: "Glutes",
    hamstring: "Hamstrings",
    hands: "Hands",
    hair: "Hair",
    head: "Head",
    knees: "Knees",
    "lower-back": "Lower Back",
    neck: "Neck",
    obliques: "Obliques",
    quadriceps: "Quads",
    tibialis: "Tibialis",
    trapezius: "Traps",
    triceps: "Triceps",
    "upper-back": "Lats & Back",
  };

  const handleMusclePress = (slug: Slug) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setSelectedMuscle(selectedMuscle === slug ? null : slug);
  };

  const activeLabels = language === "vi" ? muscleLabelsVi : muscleLabelsEn;

  const renderPointer = (slug: Slug, sets: number, side: "front" | "back") => {
    const anchor = getMuscleAnchor(slug, side);
    if (!anchor) return null;

    const { x, y, labelX, targetX, targetY, align } = anchor;
    const isLeft = align === "left";
    const textAnchorValue = isLeft ? "start" : "end";
    const isSelected = selectedMuscle === slug;
    const activeColor = isSelected ? "#FF007F" : "#00F5D4";

    return (
      <G key={`pointer-${slug}-${side}`} onPress={() => handleMusclePress(slug)}>
        {/* Glow Dot on Muscle */}
        <Circle cx={x} cy={y} r={7} fill={activeColor} opacity={0.7} />
        <Circle cx={x} cy={y} r={3} fill="#FFFFFF" />

        {/* Angled HUD connector line pointing to label */}
        <Path
          d={`M ${x} ${y} L ${isLeft ? x - 60 : x + 60} ${targetY} L ${targetX} ${targetY}`}
          stroke={activeColor}
          strokeWidth={isSelected ? 2 : 1.5}
          fill="none"
          opacity={0.8}
        />

        {/* Svg Stats Label Text */}
        <SvgText
          x={labelX}
          y={targetY - 8}
          fill="#FFFFFF"
          fontSize={22}
          fontWeight="bold"
          textAnchor={textAnchorValue}
        >
          {activeLabels[slug] || slug}
        </SvgText>
        <SvgText
          x={labelX}
          y={targetY + 20}
          fill={activeColor}
          fontSize={20}
          fontWeight="900"
          textAnchor={textAnchorValue}
        >
          {`${sets} ${language === "vi" ? "hiệp" : "sets"}`}
        </SvgText>
      </G>
    );
  };

  const renderSide = (side: "front" | "back") => {
    const SvgWrapper = gender === "male" ? SvgMaleWrapper : SvgFemaleWrapper;
    const dataSource = gender === "female"
      ? (side === "front" ? bodyFemaleFront : bodyFemaleBack)
      : (side === "front" ? bodyFront : bodyBack);

    // Dynamic scale factor (reduced to 0.72 to accommodate pointer labels in container width)
    const scale = width > 400 ? 0.72 : 0.68;

    // Filter active muscles visible on this side
    const activeSlugs = (Object.keys(muscleSets) as Slug[]).filter(
      (slug) => (muscleSets[slug] || 0) > 0 && isMuscleVisibleOnSide(slug, side)
    );

    return (
      <SvgWrapper side={side} scale={scale} border={border} expanded={true}>
        {dataSource.map((part: BodyPart) => {
          const slug = part.slug!;
          const { color } = getMuscleIntensityAndColor(slug);
          
          // Draw standard paths
          const common = part.path?.common || [];
          const left = part.path?.left || [];
          const right = part.path?.right || [];

          const allPaths = [...common, ...left, ...right];

          const isSelected = selectedMuscle === slug;
          const strokeColor = isSelected ? "#FF007F" : "rgba(0,0,0,0.4)";
          const strokeWidth = isSelected ? 1.5 : 0.8;

          return allPaths.map((dPath, pIdx) => (
            <Path
              key={`${slug}-${side}-${pIdx}`}
              d={dPath}
              fill={color}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              onPress={() => handleMusclePress(slug)}
            />
          ));
        })}

        {/* Glowing HUD dots & pointer lines for active muscles */}
        {activeSlugs.map((slug) => {
          const sets = muscleSets[slug] || 0;
          return renderPointer(slug, sets, side);
        })}
      </SvgWrapper>
    );
  };

  return (
    <View style={{ width: "100%", alignItems: "center" }}>
      {/* Front / Back Toggle Selector */}
      {/* Front / Back Toggle Selector & Info Button */}
      <View style={{ 
        flexDirection: 'row', 
        alignItems: 'center',
        width: '85%',
        gap: 8,
        marginBottom: 16
      }}>
        <View style={{ 
          flexDirection: 'row', 
          backgroundColor: 'rgba(255, 255, 255, 0.05)', 
          borderRadius: 14, 
          padding: 4,
          flex: 1
        }}>
          {(['front', 'back'] as const).map((side) => {
            const active = activeSide === side;
            const label = side === 'front' 
              ? (language === 'vi' ? 'Mặt trước' : 'Front') 
              : (language === 'vi' ? 'Mặt sau' : 'Back');
            return (
              <TouchableOpacity
                key={side}
                onPress={() => {
                  if (Platform.OS !== 'web') {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  }
                  setActiveSide(side);
                  setSelectedMuscle(null); // clear selection on side change
                }}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 10,
                  backgroundColor: active ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: active ? '#00F5D4' : '#8E8E93', fontSize: 13, fontWeight: '700' }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Info Button */}
        <TouchableOpacity
          onPress={() => {
            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            }
            setShowInfo(true);
          }}
          style={{
            width: 40,
            height: 40,
            borderRadius: 14,
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#00F5D4', fontSize: 16, fontWeight: 'bold' }}>i</Text>
        </TouchableOpacity>
      </View>

      {/* Centered Rendered Active Anatomy Model with Connector lines */}
      <View style={{ 
        width: "100%", 
        alignItems: "center", 
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.15)",
        borderRadius: 20,
        paddingVertical: 12
      }}>
        {renderSide(activeSide)}
      </View>

      {/* Legend Bar */}
      <View style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 12,
        marginTop: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        borderRadius: 10,
        paddingVertical: 8,
        paddingHorizontal: 12,
      }}>
        {[
          { color: '#1A1A1E', label: language === 'vi' ? 'Chưa tập' : 'Untrained' },
          { color: '#144D49', label: '1-5 ' + (language === 'vi' ? 'hiệp' : 'sets') },
          { color: '#00A896', label: '6-12 ' + (language === 'vi' ? 'hiệp' : 'sets') },
          { color: '#00F5D4', label: '13+ ' + (language === 'vi' ? 'hiệp' : 'sets') },
        ].map((item, idx) => (
          <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.color, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' }} />
            <Text style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 10, fontWeight: '700' }}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Selected Muscle Detail Panel */}
      {selectedMuscle && (
        <View style={{
          width: '100%',
          backgroundColor: '#161618',
          borderRadius: 16,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.05)',
          padding: 16,
          marginTop: 16,
        }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
              {activeLabels[selectedMuscle] || selectedMuscle}
            </Text>
            <TouchableOpacity onPress={() => setSelectedMuscle(null)}>
              <Text style={{ color: '#FF007F', fontSize: 12, fontWeight: '700' }}>
                {language === 'vi' ? 'Đóng' : 'Close'}
              </Text>
            </TouchableOpacity>
          </View>
          
          <Text style={{ color: '#00F5D4', fontSize: 18, fontWeight: '900', marginBottom: 8 }}>
            {`${muscleSets[selectedMuscle] || 0} ${language === 'vi' ? 'hiệp tích lũy' : 'accumulated sets'}`}
          </Text>

          <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, lineHeight: 16, marginBottom: 4 }}>
            {language === 'vi' 
              ? 'Mỗi hiệp hoàn thành của bài tập thuộc nhóm cơ chính tính 1.0 điểm, nhóm cơ phụ tính 0.5 điểm.'
              : 'Each completed set of a primary muscle exercise counts as 1.0 pt, and secondary stabilizers count as 0.5 pt.'}
          </Text>

          {/* Exercises list */}
          {muscleExercises && muscleExercises[selectedMuscle] && muscleExercises[selectedMuscle]!.length > 0 ? (
            <View style={{ marginTop: 12, borderTopWidth: 0.5, borderColor: 'rgba(255, 255, 255, 0.1)', paddingTop: 12 }}>
              <Text style={{ color: '#E3E3E3', fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
                {language === 'vi' ? 'Các bài tập đã tập:' : 'Completed exercises:'}
              </Text>
              <View style={{ gap: 6 }}>
                {muscleExercises[selectedMuscle]!.map((ex, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: '#A3A3A3', fontSize: 12, flex: 1, marginRight: 8 }}>{ex.name}</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                      {`${ex.sets} ${language === 'vi' ? 'hiệp' : 'sets'}`}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      )}

      {/* Hướng dẫn hoạt động Modal */}
      <Modal
        visible={showInfo}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowInfo(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.85)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
        }}>
          <View style={{
            width: '100%',
            backgroundColor: '#1A1A1E',
            borderRadius: 24,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.08)',
            padding: 24,
          }}>
            <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900', marginBottom: 16, textAlign: 'center', letterSpacing: 0.5 }}>
              {language === 'vi' ? 'BẢN ĐỒ HOẠT ĐỘNG CƠ BẮP' : 'MUSCLE ACTIVATION MAP'}
            </Text>
            
            <ScrollView style={{ maxHeight: 300, marginBottom: 20 }}>
              <View style={{ gap: 16 }}>
                <Text style={{ color: '#E3E3E3', fontSize: 13, lineHeight: 20 }}>
                  {language === 'vi'
                    ? 'Bản đồ cơ bắp trực quan hóa cường độ tập luyện của bạn trong thời gian thực dưới dạng biểu đồ nhiệt.'
                    : 'The muscle map visualizes your training volume in real-time as an anatomical heatmap.'}
                </Text>
                
                <View style={{ gap: 8 }}>
                  <Text style={{ color: '#00F5D4', fontSize: 13, fontWeight: '800' }}>
                    {language === 'vi' ? '1. Cơ chế tính điểm tích lũy:' : '1. Volume points calculation:'}
                  </Text>
                  <Text style={{ color: '#A3A3A3', fontSize: 12, lineHeight: 18, paddingLeft: 8 }}>
                    {language === 'vi'
                      ? '• Nhóm cơ chính (Primary): Cộng 1.0 điểm/hiệp hoàn thành.'
                      : '• Primary target muscles: +1.0 point per completed set.'}
                  </Text>
                  <Text style={{ color: '#A3A3A3', fontSize: 12, lineHeight: 18, paddingLeft: 8 }}>
                    {language === 'vi'
                      ? '• Nhóm cơ phụ (Secondary): Cộng 0.5 điểm/hiệp hoàn thành.'
                      : '• Secondary stabilizers: +0.5 point per completed set.'}
                  </Text>
                </View>

                <View style={{ gap: 8 }}>
                  <Text style={{ color: '#00F5D4', fontSize: 13, fontWeight: '800' }}>
                    {language === 'vi' ? '2. Thang đo mức độ phát sáng:' : '2. Glowing intensity color scale:'}
                  </Text>
                  <Text style={{ color: '#A3A3A3', fontSize: 12, lineHeight: 18, paddingLeft: 8 }}>
                    {language === 'vi'
                      ? '• Chưa tập: Màu xám tối.'
                      : '• Untrained: Dark carbon gray.'}
                  </Text>
                  <Text style={{ color: '#A3A3A3', fontSize: 12, lineHeight: 18, paddingLeft: 8 }}>
                    {language === 'vi'
                      ? '• 1-5 hiệp (Nhẹ): Xanh ngọc tối.'
                      : '• 1-5 sets (Light): Muted teal glow.'}
                  </Text>
                  <Text style={{ color: '#A3A3A3', fontSize: 12, lineHeight: 18, paddingLeft: 8 }}>
                    {language === 'vi'
                      ? '• 6-12 hiệp (Vừa): Xanh ngọc trung bình.'
                      : '• 6-12 sets (Medium): Vibrant cyan.'}
                  </Text>
                  <Text style={{ color: '#A3A3A3', fontSize: 12, lineHeight: 18, paddingLeft: 8 }}>
                    {language === 'vi'
                      ? '• Trên 12 hiệp (Nặng): Xanh Neon phát sáng.'
                      : '• 13+ sets (Heavy): Glowing neon cyan.'}
                  </Text>
                </View>

                <Text style={{ color: '#A3A3A3', fontSize: 12, lineHeight: 18, fontStyle: 'italic' }}>
                  {language === 'vi'
                    ? '* Mẹo: Bạn có thể nhấn trực tiếp vào bất kỳ vùng cơ nào trên hình nộm hoặc nhãn để xem chi tiết số hiệp tích lũy.'
                    : '* Tip: You can tap directly on any muscle group path or label to view detail stats.'}
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              onPress={() => setShowInfo(false)}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 14,
                paddingVertical: 12,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#000000', fontSize: 14, fontWeight: '800' }}>
                {language === 'vi' ? 'Đã hiểu' : 'Got it'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};
