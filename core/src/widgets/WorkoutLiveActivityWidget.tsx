import { createLiveActivity, type LiveActivityComponent } from 'expo-widgets';
import {
  Button,
  HStack,
  Image,
  ProgressView,
  Spacer,
  Text,
  VStack,
} from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  font,
  foregroundStyle,
  frame,
  labelsHidden,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  progressViewStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';

export type WorkoutLiveActivityProps = {
  mode: 'active' | 'rest';
  routineName: string;
  exerciseName: string;
  setLabel: string;
  targetLabel: string;
  completedSets: number;
  totalSets: number;
  workoutStartMs: number;
  restStartMs: number;
  restEndMs: number;
  prBadge: string;
};

const workoutLiveActivityLayout: LiveActivityComponent<WorkoutLiveActivityProps> = (props) => {
  'widget';

  const isRest = props.mode === 'rest' && props.restEndMs > props.restStartMs;
  const hasPR = Boolean(props.prBadge && props.prBadge.length > 0);
  const safeTotal = props.totalSets > 0 ? props.totalSets : 1;
  const safeCompleted = Math.min(safeTotal, Math.max(0, props.completedSets || 0));
  const progressValue = safeCompleted / safeTotal;
  const progressPct = Math.round(progressValue * 100);

  const workoutStart = new Date(props.workoutStartMs || Date.now());
  const restRange = {
    lower: new Date(props.restStartMs || Date.now()),
    upper: new Date(
      props.restEndMs > props.restStartMs ? props.restEndMs : Date.now() + 60000
    ),
  };

  const accentColor = isRest ? '#38BDF8' : hasPR ? '#FBBF24' : '#FFFFFF';

  return {
    banner: (
      <VStack
        alignment="leading"
        spacing={10}
        modifiers={[
          padding({ horizontal: 16, vertical: 14 }),
          activityBackgroundTint('#090A0F'),
        ]}
      >
        <HStack spacing={6} alignment="center">
          <Image
            systemName={isRest ? 'timer' : hasPR ? 'trophy.fill' : 'dumbbell.fill'}
            color={accentColor}
            size={13}
          />
          <Text
            modifiers={[
              font({ size: 12, weight: 'heavy', design: 'rounded' }),
              foregroundStyle('#FFFFFF'),
            ]}
          >
            CORE
          </Text>
          <Text
            modifiers={[
              font({ size: 12, weight: 'medium' }),
              foregroundStyle('#9CA3AF'),
              lineLimit(1),
            ]}
          >
            {`| ${props.routineName}`}
          </Text>
          <Spacer />
          <Text
            date={workoutStart}
            dateStyle="timer"
            modifiers={[
              font({ size: 12, weight: 'semibold', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle('#9CA3AF'),
            ]}
          />
        </HStack>

        {isRest ? (
          <VStack alignment="leading" spacing={6}>
            <HStack alignment="lastTextBaseline" spacing={8}>
              <Text
                timerInterval={restRange}
                countsDown={true}
                modifiers={[
                  font({ size: 28, weight: 'black', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#FFFFFF'),
                ]}
              />
              <Text
                modifiers={[
                  font({ size: 12, weight: 'bold' }),
                  foregroundStyle('#38BDF8'),
                ]}
              >
                Đang nghỉ phục hồi
              </Text>
              <Spacer />
            </HStack>

            <Text
              modifiers={[
                font({ size: 13, weight: 'medium' }),
                foregroundStyle('#D1D5DB'),
                lineLimit(1),
              ]}
            >
              {`Tiếp theo: ${props.exerciseName} • ${props.setLabel} (${props.targetLabel})`}
            </Text>

            <ProgressView
              timerInterval={restRange}
              countsDown={true}
              modifiers={[
                progressViewStyle('linear'),
                labelsHidden(),
                tint('#38BDF8'),
              ]}
            />

            <HStack alignment="center" spacing={8}>
              <Text
                modifiers={[
                  font({ size: 11, weight: 'semibold' }),
                  foregroundStyle('#9CA3AF'),
                ]}
              >
                {`${safeCompleted}/${safeTotal} hiệp (${progressPct}%)`}
              </Text>
              <Spacer />
              <Button
                target="rest_add_15s"
                label="+15s"
                modifiers={[
                  buttonStyle('bordered'),
                  buttonBorderShape('capsule'),
                  controlSize('small'),
                  tint('#38BDF8'),
                ]}
              />
              <Button
                target="rest_skip"
                label="Tập tiếp"
                systemImage="forward.fill"
                modifiers={[
                  buttonStyle('borderedProminent'),
                  buttonBorderShape('capsule'),
                  controlSize('small'),
                  tint('#38BDF8'),
                  foregroundStyle('#050506'),
                ]}
              />
            </HStack>
          </VStack>
        ) : (
          <VStack alignment="leading" spacing={6}>
            {hasPR ? (
              <Text
                modifiers={[
                  font({ size: 12, weight: 'bold' }),
                  foregroundStyle('#FBBF24'),
                  lineLimit(1),
                ]}
              >
                {props.prBadge}
              </Text>
            ) : null}

            <Text
              modifiers={[
                font({ size: 19, weight: 'heavy' }),
                foregroundStyle('#FFFFFF'),
                lineLimit(1),
              ]}
            >
              {props.exerciseName}
            </Text>

            <Text
              modifiers={[
                font({ size: 13, weight: 'medium' }),
                foregroundStyle('#D1D5DB'),
                lineLimit(1),
              ]}
            >
              {`${props.setLabel}  •  Mục tiêu: ${props.targetLabel}`}
            </Text>

            <ProgressView
              value={progressValue}
              modifiers={[
                progressViewStyle('linear'),
                labelsHidden(),
                tint(hasPR ? '#FBBF24' : '#FFFFFF'),
              ]}
            />

            <HStack alignment="center" spacing={8}>
              <Text
                modifiers={[
                  font({ size: 11, weight: 'semibold' }),
                  foregroundStyle('#9CA3AF'),
                ]}
              >
                {`Tiến độ: ${safeCompleted}/${safeTotal} hiệp (${progressPct}%)`}
              </Text>
              <Spacer />
              <Button
                target="complete_set"
                label="Xong hiệp"
                systemImage="checkmark.circle.fill"
                modifiers={[
                  buttonStyle('borderedProminent'),
                  buttonBorderShape('capsule'),
                  controlSize('small'),
                  tint('#FFFFFF'),
                  foregroundStyle('#050506'),
                ]}
              />
            </HStack>
          </VStack>
        )}
      </VStack>
    ),

    bannerSmall: (
      <VStack alignment="leading" spacing={4} modifiers={[padding({ all: 8 })]}>
        <Text
          modifiers={[
            font({ size: 12, weight: 'bold' }),
            foregroundStyle('#FFFFFF'),
            lineLimit(1),
          ]}
        >
          {props.exerciseName}
        </Text>
        {isRest ? (
          <Text
            timerInterval={restRange}
            countsDown={true}
            modifiers={[
              font({ size: 14, weight: 'black', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle('#38BDF8'),
            ]}
          />
        ) : (
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle('#9CA3AF'),
              lineLimit(1),
            ]}
          >
            {`${props.setLabel} • ${props.targetLabel}`}
          </Text>
        )}
      </VStack>
    ),

    compactLeading: isRest ? (
      <HStack spacing={4} alignment="center">
        <Image systemName="timer" color="#38BDF8" size={13} />
        <Text
          modifiers={[
            font({ size: 12, weight: 'bold' }),
            foregroundStyle('#38BDF8'),
          ]}
        >
          Nghỉ
        </Text>
      </HStack>
    ) : (
      <HStack spacing={4} alignment="center">
        <Image
          systemName={hasPR ? 'trophy.fill' : 'dumbbell.fill'}
          color={hasPR ? '#FBBF24' : '#FFFFFF'}
          size={13}
        />
        <Text
          modifiers={[
            font({ size: 12, weight: 'bold' }),
            foregroundStyle('#FFFFFF'),
            lineLimit(1),
          ]}
        >
          {props.setLabel}
        </Text>
      </HStack>
    ),

    compactTrailing: isRest ? (
      <Text
        timerInterval={restRange}
        countsDown={true}
        modifiers={[
          font({ size: 13, weight: 'bold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('#38BDF8'),
          lineLimit(1),
          minimumScaleFactor(0.75),
          frame({ width: 50, alignment: 'trailing' }),
        ]}
      />
    ) : (
      <Text
        date={workoutStart}
        dateStyle="timer"
        modifiers={[
          font({ size: 12, weight: 'bold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(hasPR ? '#FBBF24' : '#E5E7EB'),
          lineLimit(1),
          minimumScaleFactor(0.75),
          frame({ width: 52, alignment: 'trailing' }),
        ]}
      />
    ),

    minimal: (
      <Image
        systemName={isRest ? 'timer' : hasPR ? 'trophy.fill' : 'dumbbell.fill'}
        color={accentColor}
        size={14}
      />
    ),

    expandedLeading: (
      <HStack spacing={5} alignment="center">
        <Image
          systemName={isRest ? 'timer' : hasPR ? 'trophy.fill' : 'dumbbell.fill'}
          color={accentColor}
          size={14}
        />
        <Text
          modifiers={[
            font({ size: 12, weight: 'heavy', design: 'rounded' }),
            foregroundStyle('#FFFFFF'),
          ]}
        >
          CORE
        </Text>
      </HStack>
    ),

    expandedTrailing: isRest ? (
      <Text
        timerInterval={restRange}
        countsDown={true}
        modifiers={[
          font({ size: 16, weight: 'black', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('#38BDF8'),
        ]}
      />
    ) : (
      <Text
        date={workoutStart}
        dateStyle="timer"
        modifiers={[
          font({ size: 13, weight: 'bold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('#9CA3AF'),
        ]}
      />
    ),

    expandedCenter: (
      <Text
        modifiers={[
          font({ size: 13, weight: 'bold' }),
          foregroundStyle(hasPR ? '#FBBF24' : '#FFFFFF'),
          lineLimit(1),
        ]}
      >
        {hasPR ? props.prBadge : props.exerciseName}
      </Text>
    ),

    expandedBottom: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ top: 4 })]}>
        <Text
          modifiers={[
            font({ size: 12, weight: 'medium' }),
            foregroundStyle('#D1D5DB'),
            lineLimit(1),
          ]}
        >
          {isRest
            ? `Chuẩn bị: ${props.exerciseName} • ${props.setLabel} (${props.targetLabel})`
            : `${props.setLabel} • Mục tiêu: ${props.targetLabel}`}
        </Text>

        {isRest ? (
          <ProgressView
            timerInterval={restRange}
            countsDown={true}
            modifiers={[
              progressViewStyle('linear'),
              labelsHidden(),
              tint('#38BDF8'),
            ]}
          />
        ) : (
          <ProgressView
            value={progressValue}
            modifiers={[
              progressViewStyle('linear'),
              labelsHidden(),
              tint(hasPR ? '#FBBF24' : '#FFFFFF'),
            ]}
          />
        )}

        <HStack alignment="center" spacing={8}>
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle('#9CA3AF'),
            ]}
          >
            {`${safeCompleted}/${safeTotal} hiệp`}
          </Text>
          <Spacer />
          {isRest ? (
            <HStack spacing={6}>
              <Button
                target="rest_add_15s"
                label="+15s"
                modifiers={[
                  buttonStyle('bordered'),
                  buttonBorderShape('capsule'),
                  controlSize('small'),
                  tint('#38BDF8'),
                ]}
              />
              <Button
                target="rest_skip"
                label="Tập tiếp"
                modifiers={[
                  buttonStyle('borderedProminent'),
                  buttonBorderShape('capsule'),
                  controlSize('small'),
                  tint('#38BDF8'),
                  foregroundStyle('#050506'),
                ]}
              />
            </HStack>
          ) : (
            <Button
              target="complete_set"
              label="Xong hiệp"
              systemImage="checkmark.circle.fill"
              modifiers={[
                buttonStyle('borderedProminent'),
                buttonBorderShape('capsule'),
                controlSize('small'),
                tint('#FFFFFF'),
                foregroundStyle('#050506'),
              ]}
            />
          )}
        </HStack>
      </VStack>
    ),
  };
};

export const CoreWorkoutLiveActivity = createLiveActivity(
  'CoreWorkoutLiveActivity',
  workoutLiveActivityLayout
);
