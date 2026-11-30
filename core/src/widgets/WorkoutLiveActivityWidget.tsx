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
  mode: 'active' | 'rest' | 'timed' | 'complete';
  routineName: string;
  exerciseName: string;
  setLabel: string;
  compactSetLabel: string;
  targetLabel: string;
  completedSets: number;
  totalSets: number;
  workoutStartMs: number;
  timerStartMs: number;
  timerEndMs: number;
  prBadge: string;
};

const workoutLiveActivityLayout: LiveActivityComponent<WorkoutLiveActivityProps> = (props) => {
  'widget';

  const hasValidTimer = props.timerEndMs > props.timerStartMs;
  const isRest = props.mode === 'rest' && hasValidTimer;
  const isTimed = props.mode === 'timed' && hasValidTimer;
  const isComplete = props.mode === 'complete';
  const hasPR = Boolean(props.prBadge && props.prBadge.length > 0);

  const safeTotal = props.totalSets > 0 ? props.totalSets : 1;
  const safeCompleted = Math.min(safeTotal, Math.max(0, props.completedSets || 0));
  const progressValue = isComplete ? 1 : safeCompleted / safeTotal;
  const progressPct = Math.round(progressValue * 100);

  const workoutStart = new Date(props.workoutStartMs || Date.now());
  const timerRange = {
    lower: new Date(props.timerStartMs || Date.now()),
    upper: new Date(hasValidTimer ? props.timerEndMs : Date.now() + 60000),
  };

  const accentColor = isRest
    ? '#38BDF8'
    : isTimed || isComplete
    ? '#34C759'
    : hasPR
    ? '#FBBF24'
    : '#FFFFFF';

  const headerIcon = isRest
    ? 'timer'
    : isTimed
    ? 'stopwatch.fill'
    : isComplete
    ? 'checkmark.circle.fill'
    : hasPR
    ? 'trophy.fill'
    : 'dumbbell.fill';

  return {
    banner: (
      <VStack
        alignment="leading"
        spacing={10}
        modifiers={[
          padding({ horizontal: 16, vertical: 14 }),
          activityBackgroundTint('#08090D'),
        ]}
      >
        {/* Minimal Micro-Header */}
        <HStack spacing={6} alignment="center">
          <Image systemName={headerIcon} color={accentColor} size={12} />
          <Text
            modifiers={[
              font({ size: 11, weight: 'black', design: 'rounded' }),
              foregroundStyle('#FFFFFF'),
            ]}
          >
            CORE
          </Text>
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              foregroundStyle('#71717A'),
              lineLimit(1),
            ]}
          >
            {`· ${props.routineName}`}
          </Text>
          <Spacer />
          <Text
            date={workoutStart}
            dateStyle="timer"
            modifiers={[
              font({ size: 12, weight: 'bold', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle('#A1A1AA'),
            ]}
          />
        </HStack>

        {isRest ? (
          <VStack alignment="leading" spacing={8}>
            <HStack alignment="center" spacing={10}>
              <Text
                timerInterval={timerRange}
                countsDown={true}
                modifiers={[
                  font({ size: 34, weight: 'black', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#FFFFFF'),
                ]}
              />
              <Spacer />
              <VStack alignment="trailing" spacing={2}>
                <Text
                  modifiers={[
                    font({ size: 13.5, weight: 'bold' }),
                    foregroundStyle('#FFFFFF'),
                    lineLimit(1),
                  ]}
                >
                  {props.exerciseName}
                </Text>
                <Text
                  modifiers={[
                    font({ size: 12, weight: 'bold' }),
                    foregroundStyle('#38BDF8'),
                    lineLimit(1),
                  ]}
                >
                  {`${props.setLabel} · ${props.targetLabel}`}
                </Text>
              </VStack>
            </HStack>

            <ProgressView
              timerInterval={timerRange}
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
                  font({ size: 11.5, weight: 'bold', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#71717A'),
                ]}
              >
                {`${safeCompleted}/${safeTotal} hiệp`}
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
                label="Bỏ qua"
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
        ) : isTimed ? (
          <VStack alignment="leading" spacing={8}>
            <HStack alignment="center" spacing={10}>
              <Text
                timerInterval={timerRange}
                countsDown={true}
                modifiers={[
                  font({ size: 34, weight: 'black', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#34C759'),
                ]}
              />
              <Spacer />
              <VStack alignment="trailing" spacing={2}>
                <Text
                  modifiers={[
                    font({ size: 14, weight: 'heavy' }),
                    foregroundStyle('#FFFFFF'),
                    lineLimit(1),
                  ]}
                >
                  {props.exerciseName}
                </Text>
                <Text
                  modifiers={[
                    font({ size: 12, weight: 'bold' }),
                    foregroundStyle('#34C759'),
                    lineLimit(1),
                  ]}
                >
                  {`${props.setLabel} · ${props.targetLabel}`}
                </Text>
              </VStack>
            </HStack>

            <ProgressView
              timerInterval={timerRange}
              countsDown={true}
              modifiers={[
                progressViewStyle('linear'),
                labelsHidden(),
                tint('#34C759'),
              ]}
            />

            <HStack alignment="center" spacing={8}>
              <Text
                modifiers={[
                  font({ size: 11.5, weight: 'bold', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#71717A'),
                ]}
              >
                {`${safeCompleted}/${safeTotal} hiệp`}
              </Text>
              <Spacer />
              <Button
                target="complete_timed_set"
                label="Hoàn tất"
                systemImage="checkmark"
                modifiers={[
                  buttonStyle('borderedProminent'),
                  buttonBorderShape('capsule'),
                  controlSize('small'),
                  tint('#34C759'),
                  foregroundStyle('#050506'),
                ]}
              />
            </HStack>
          </VStack>
        ) : isComplete ? (
          <VStack alignment="leading" spacing={8}>
            <HStack alignment="center" spacing={10}>
              <VStack alignment="leading" spacing={2}>
                <Text
                  modifiers={[
                    font({ size: 18, weight: 'heavy' }),
                    foregroundStyle('#FFFFFF'),
                    lineLimit(1),
                  ]}
                >
                  {`Hoàn tất ${safeTotal}/${safeTotal} hiệp`}
                </Text>
                <Text
                  modifiers={[
                    font({ size: 12, weight: 'semibold' }),
                    foregroundStyle('#34C759'),
                    lineLimit(1),
                  ]}
                >
                  Chạm để lưu kết quả buổi tập
                </Text>
              </VStack>
              <Spacer />
              <Text
                modifiers={[
                  font({ size: 22, weight: 'black', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#34C759'),
                ]}
              >
                100%
              </Text>
            </HStack>

            <ProgressView
              value={1}
              modifiers={[
                progressViewStyle('linear'),
                labelsHidden(),
                tint('#34C759'),
              ]}
            />
          </VStack>
        ) : (
          <VStack alignment="leading" spacing={7}>
            {hasPR ? (
              <Text
                modifiers={[
                  font({ size: 11.5, weight: 'heavy' }),
                  foregroundStyle('#FBBF24'),
                  lineLimit(1),
                ]}
              >
                {`🏆 ${props.prBadge}`}
              </Text>
            ) : null}

            <Text
              modifiers={[
                font({ size: 18.5, weight: 'heavy' }),
                foregroundStyle('#FFFFFF'),
                lineLimit(1),
              ]}
            >
              {props.exerciseName}
            </Text>

            <HStack alignment="firstTextBaseline" spacing={6}>
              <Text
                modifiers={[
                  font({ size: 15, weight: 'heavy', design: 'rounded' }),
                  foregroundStyle('#FFFFFF'),
                  lineLimit(1),
                ]}
              >
                {props.targetLabel}
              </Text>
              <Text
                modifiers={[
                  font({ size: 12.5, weight: 'bold' }),
                  foregroundStyle('#9CA3AF'),
                  lineLimit(1),
                ]}
              >
                {`· ${props.setLabel}`}
              </Text>
              <Spacer />
              <Text
                modifiers={[
                  font({ size: 12, weight: 'bold', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#71717A'),
                ]}
              >
                {`${safeCompleted}/${safeTotal}`}
              </Text>
            </HStack>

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
                  font({ size: 11.5, weight: 'bold', design: 'rounded' }),
                  monospacedDigit(),
                  foregroundStyle('#71717A'),
                ]}
              >
                {`${progressPct}%`}
              </Text>
              <Spacer />
              <Button
                target="complete_set"
                label="Xong hiệp"
                systemImage="checkmark"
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
          {isComplete ? 'Hoàn tất buổi tập' : props.exerciseName}
        </Text>
        {isRest || isTimed ? (
          <Text
            timerInterval={timerRange}
            countsDown={true}
            modifiers={[
              font({ size: 15, weight: 'black', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle(isTimed ? '#34C759' : '#38BDF8'),
            ]}
          />
        ) : (
          <Text
            modifiers={[
              font({ size: 11, weight: 'bold' }),
              foregroundStyle(isComplete ? '#34C759' : '#9CA3AF'),
              lineLimit(1),
            ]}
          >
            {isComplete ? `${safeTotal}/${safeTotal} hiệp` : `${props.compactSetLabel} · ${props.targetLabel}`}
          </Text>
        )}
      </VStack>
    ),

    compactLeading: isRest ? (
      <Image systemName="timer" color="#38BDF8" size={14} />
    ) : isTimed ? (
      <Image systemName="stopwatch.fill" color="#34C759" size={14} />
    ) : isComplete ? (
      <Image systemName="checkmark.circle.fill" color="#34C759" size={14} />
    ) : (
      <HStack spacing={4} alignment="center">
        <Image
          systemName={hasPR ? 'trophy.fill' : 'dumbbell.fill'}
          color={hasPR ? '#FBBF24' : '#FFFFFF'}
          size={12}
        />
        <Text
          modifiers={[
            font({ size: 12, weight: 'bold', design: 'rounded' }),
            monospacedDigit(),
            foregroundStyle('#FFFFFF'),
            lineLimit(1),
          ]}
        >
          {props.compactSetLabel}
        </Text>
      </HStack>
    ),

    compactTrailing: isRest || isTimed ? (
      <Text
        timerInterval={timerRange}
        countsDown={true}
        modifiers={[
          font({ size: 13, weight: 'bold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(isTimed ? '#34C759' : '#38BDF8'),
          lineLimit(1),
          minimumScaleFactor(0.75),
          frame({ width: 50, alignment: 'trailing' }),
        ]}
      />
    ) : isComplete ? (
      <Text
        modifiers={[
          font({ size: 12, weight: 'heavy', design: 'rounded' }),
          foregroundStyle('#34C759'),
          lineLimit(1),
        ]}
      >
        100%
      </Text>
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

    minimal: <Image systemName={headerIcon} color={accentColor} size={14} />,

    expandedLeading: (
      <HStack spacing={5} alignment="center">
        <Image systemName={headerIcon} color={accentColor} size={13} />
        <Text
          modifiers={[
            font({ size: 11.5, weight: 'black', design: 'rounded' }),
            foregroundStyle('#FFFFFF'),
          ]}
        >
          CORE
        </Text>
      </HStack>
    ),

    expandedTrailing: isRest || isTimed ? (
      <Text
        timerInterval={timerRange}
        countsDown={true}
        modifiers={[
          font({ size: 16, weight: 'black', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(isTimed ? '#34C759' : '#38BDF8'),
        ]}
      />
    ) : isComplete ? (
      <Text
        modifiers={[
          font({ size: 13, weight: 'black', design: 'rounded' }),
          foregroundStyle('#34C759'),
        ]}
      >
        100%
      </Text>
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
        {isComplete ? `Hoàn tất ${safeTotal}/${safeTotal} hiệp` : hasPR ? props.prBadge : props.exerciseName}
      </Text>
    ),

    expandedBottom: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ top: 4 })]}>
        {!isComplete ? (
          <Text
            modifiers={[
              font({ size: 12, weight: 'semibold' }),
              foregroundStyle(isRest ? '#38BDF8' : isTimed ? '#34C759' : '#D1D5DB'),
              lineLimit(1),
            ]}
          >
            {`${props.setLabel} · ${props.targetLabel}`}
          </Text>
        ) : (
          <Text
            modifiers={[
              font({ size: 12, weight: 'semibold' }),
              foregroundStyle('#34C759'),
              lineLimit(1),
            ]}
          >
            Chạm để lưu kết quả buổi tập
          </Text>
        )}

        {isRest || isTimed ? (
          <ProgressView
            timerInterval={timerRange}
            countsDown={true}
            modifiers={[
              progressViewStyle('linear'),
              labelsHidden(),
              tint(isTimed ? '#34C759' : '#38BDF8'),
            ]}
          />
        ) : (
          <ProgressView
            value={progressValue}
            modifiers={[
              progressViewStyle('linear'),
              labelsHidden(),
              tint(isComplete ? '#34C759' : hasPR ? '#FBBF24' : '#FFFFFF'),
            ]}
          />
        )}

        <HStack alignment="center" spacing={8}>
          <Text
            modifiers={[
              font({ size: 11, weight: 'bold', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle('#71717A'),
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
                label="Bỏ qua"
                modifiers={[
                  buttonStyle('borderedProminent'),
                  buttonBorderShape('capsule'),
                  controlSize('small'),
                  tint('#38BDF8'),
                  foregroundStyle('#050506'),
                ]}
              />
            </HStack>
          ) : isTimed ? (
            <Button
              target="complete_timed_set"
              label="Hoàn tất"
              systemImage="checkmark"
              modifiers={[
                buttonStyle('borderedProminent'),
                buttonBorderShape('capsule'),
                controlSize('small'),
                tint('#34C759'),
                foregroundStyle('#050506'),
              ]}
            />
          ) : isComplete ? null : (
            <Button
              target="complete_set"
              label="Xong hiệp"
              systemImage="checkmark"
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
