#!/usr/bin/env node
/**
 * Compiles src/widgets/WorkoutLiveActivityWidget.tsx via babel-preset-expo,
 * verifies it inside ExpoWidgets.bundle, and embeds the compiled layout string
 * directly into node_modules/expo-widgets/ios/Widgets/Utils.swift as a fallback.
 *
 * Why: When an unsigned IPA is re-signed by sideloaders (AltStore, SideStore,
 * Sideloadly, ESign, free Apple ID), App Group UserDefaults (`WidgetsStorage`)
 * is often unavailable across the main app and ExpoWidgetsTarget.appex.
 * Embedding the layout directly inside the compiled extension binary ensures
 * the Lock Screen & Dynamic Island Live Activity ALWAYS renders, while live
 * workout props continue to arrive natively via Apple's ActivityKit IPC.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const babel = require('@babel/core');

const projectRoot = process.cwd();
const widgetFile = path.join(projectRoot, 'src', 'widgets', 'WorkoutLiveActivityWidget.tsx');
const bundleFile = path.join(
  projectRoot,
  'node_modules',
  'expo-widgets',
  'bundle',
  'build',
  'ExpoWidgets.bundle'
);
const utilsSwiftFile = path.join(
  projectRoot,
  'node_modules',
  'expo-widgets',
  'ios',
  'Widgets',
  'Utils.swift'
);

if (!fs.existsSync(widgetFile)) {
  throw new Error(`Widget file not found: ${widgetFile}`);
}
if (!fs.existsSync(utilsSwiftFile)) {
  throw new Error(`ExpoWidgets Utils.swift not found: ${utilsSwiftFile}`);
}

// 1. Compile WorkoutLiveActivityWidget.tsx with babel-preset-expo
const src = fs.readFileSync(widgetFile, 'utf8');
const transformed = babel.transformSync(src, {
  filename: widgetFile,
  presets: ['babel-preset-expo'],
  caller: { name: 'metro', platform: 'ios', isDev: false, engine: 'hermes' },
});

if (!transformed?.code) {
  throw new Error('Babel transform returned empty code for WorkoutLiveActivityWidget.tsx');
}

// 2. Capture the compiled layout string passed to createLiveActivity(...)
let capturedName = null;
let capturedLayout = null;
const fakeRequire = (id) => {
  if (id === 'expo-widgets') {
    return {
      createLiveActivity: (name, layout) => {
        capturedName = name;
        capturedLayout = layout;
        return {};
      },
    };
  }
  return new Proxy({}, { get: () => () => {} });
};

new Function('require', 'exports', 'module', transformed.code)(
  fakeRequire,
  {},
  { exports: {} }
);

if (typeof capturedLayout !== 'string' || capturedLayout.length < 100) {
  throw new Error(`Failed to capture compiled Live Activity layout (name=${capturedName})`);
}

// 3. Sanity-verify the layout evaluates cleanly for both rest & active+PR modes inside ExpoWidgets.bundle
if (fs.existsSync(bundleFile)) {
  const bundleCode = fs.readFileSync(bundleFile, 'utf8');
  const ctx = vm.createContext({ console });
  vm.runInContext(bundleCode, ctx);
  ctx.__expoWidgetLayout = vm.runInContext(`(${capturedLayout})`, ctx);
  const testCases = [
    {
      label: 'rest',
      props: {
        mode: 'rest',
        routineName: 'PUSH',
        exerciseName: 'Bench Press',
        setLabel: 'Hiệp 2/4',
        compactSetLabel: '2/4',
        targetLabel: '80kg × 8',
        completedSets: 5,
        totalSets: 16,
        workoutStartMs: Date.now() - 600000,
        timerStartMs: Date.now(),
        timerEndMs: Date.now() + 90000,
        prBadge: '',
      },
    },
    {
      label: 'timed',
      props: {
        mode: 'timed',
        routineName: 'CORE',
        exerciseName: 'Plank',
        setLabel: 'Hiệp 2/3',
        compactSetLabel: '2/3',
        targetLabel: '60s',
        completedSets: 10,
        totalSets: 16,
        workoutStartMs: Date.now() - 900000,
        timerStartMs: Date.now(),
        timerEndMs: Date.now() + 60000,
        prBadge: '',
      },
    },
    {
      label: 'complete',
      props: {
        mode: 'complete',
        routineName: 'PUSH',
        exerciseName: 'Rope Pushdown',
        setLabel: 'Hiệp 4/4',
        compactSetLabel: '4/4',
        targetLabel: '25kg × 12',
        completedSets: 16,
        totalSets: 16,
        workoutStartMs: Date.now() - 2400000,
        timerStartMs: 0,
        timerEndMs: 0,
        prBadge: '',
      },
    },
    {
      label: 'active+PR',
      props: {
        mode: 'active',
        routineName: 'PUSH',
        exerciseName: 'Bench Press',
        setLabel: 'Hiệp 3/4',
        compactSetLabel: '3/4',
        targetLabel: '85kg × 8',
        completedSets: 6,
        totalSets: 16,
        workoutStartMs: Date.now() - 660000,
        timerStartMs: 0,
        timerEndMs: 0,
        prBadge: 'KỶ LỤC MỚI · 85kg × 8',
      },
    },
  ];
  for (const tc of testCases) {
    const rendered = ctx.__expoWidgetRender(tc.props, { colorScheme: 'dark' });
    if (!rendered || !rendered.banner || !rendered.compactLeading || !rendered.expandedBottom) {
      throw new Error(`Compiled Live Activity layout failed verification render for mode=${tc.label}!`);
    }
  }
  console.log(
    `[embed-live-activity] Verified "${capturedName}" (${capturedLayout.length} bytes, modes: ${testCases.map((t) => t.label).join(', ')})`
  );
}

// 4. Patch Utils.swift so getLiveActivityNodes falls back to the embedded layout
let swiftSrc = fs.readFileSync(utilsSwiftFile, 'utf8');

// Choose a Swift raw string delimiter that cannot appear inside the layout JS
let hashes = '###';
while (capturedLayout.includes(`"${hashes}`) || capturedLayout.includes(`${hashes}"`)) {
  hashes += '#';
}

const embeddedConstBlock = `// CORE_EMBEDDED_LIVE_ACTIVITY_START
private let coreEmbeddedLiveActivityLayouts: [String: String] = [
  ${JSON.stringify(capturedName)}: ${hashes}"${capturedLayout}"${hashes}
]
// CORE_EMBEDDED_LIVE_ACTIVITY_END`;

if (swiftSrc.includes('// CORE_EMBEDDED_LIVE_ACTIVITY_START')) {
  swiftSrc = swiftSrc.replace(
    /\/\/ CORE_EMBEDDED_LIVE_ACTIVITY_START[\s\S]*?\/\/ CORE_EMBEDDED_LIVE_ACTIVITY_END/,
    embeddedConstBlock
  );
} else {
  const targetLine = `let layout = WidgetsStorage.getString(forKey: "__expo_widgets_live_activity_\\(name)_layout") ?? ""`;
  if (!swiftSrc.includes(targetLine)) {
    throw new Error('Could not locate layout lookup line in ExpoWidgets Utils.swift');
  }
  const replacementLine = `let storedLayout = WidgetsStorage.getString(forKey: "__expo_widgets_live_activity_\\(name)_layout")
  let layout = (storedLayout != nil && !storedLayout!.isEmpty)
    ? storedLayout!
    : (WidgetsLayoutRegistry.layout(for: name) ?? coreEmbeddedLiveActivityLayouts[name] ?? "")`;

  swiftSrc = swiftSrc.replace(targetLine, replacementLine);
  swiftSrc = `${swiftSrc.trimEnd()}\n\n${embeddedConstBlock}\n`;
}

fs.writeFileSync(utilsSwiftFile, swiftSrc, 'utf8');
console.log(`[embed-live-activity] Embedded "${capturedName}" layout into ${utilsSwiftFile}`);
