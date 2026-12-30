import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { PlanPicker } from '@/components/PlanPicker';
import { Button, Screen } from '@/components/ui';
import { GlowLogo } from '@/components/LogoGlow';
import { TIERS, unitOf, type PlanChoice } from '@/constants/plans';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { PREMIUM_FEATURES } from '@/features/editor/tools';
import { track } from '@/lib/analytics';
import { clearWantedPlan, writeWantedPlan } from '@/lib/billing/wantedPlan';
import { useSession } from '@/lib/session';

const SAMPLE = require('@/assets/images/sample.jpg');
const SAMPLE_RATIO = 1600 / 1100;

const SLIDES = [
  {
    title: 'Your whole photo, any feed.',
    body: 'Fit photos to Instagram, TikTok, YouTube and more without cutting anything off.',
  },
  {
    title: 'A size for every platform.',
    body: 'Pick a size for Instagram, TikTok, YouTube, Pinterest and more, or type your own. Then add a border, a filter or text.',
  },
  {
    title: 'AI that fills the frame.',
    body: 'AI Expand paints new scenery around your photo, removes or swaps backgrounds and erases what you don’t want.',
  },
];
/** The slides, then the plans. */
const STEPS = SLIDES.length + 1;

// The widest visual is about 320 px; smaller windows shrink it instead of overflowing.
const VISUAL_BASE = 320;

/** The sample photo shown whole in a frame of any shape, with its own blurred copy filling the gaps. */
function Frame({ w, h, radius = Radius.md }: { w: number; h: number; radius?: number }) {
  return (
    <View style={[styles.frame, { width: w, height: h, borderRadius: radius }]}>
      <Image source={SAMPLE} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={16} />
      <Image source={SAMPLE} style={StyleSheet.absoluteFill} contentFit="contain" />
    </View>
  );
}

function BeforeAfter({ scale }: { scale: number }) {
  const h = 120 * scale;
  const beforeW = 112 * scale;
  return (
    <View
      style={styles.visual}
      accessible
      accessibilityLabel="The sample photo before, then fitted whole into a 4 by 5 frame and a 9 by 16 frame">
      <View style={styles.col}>
        <Frame w={beforeW} h={beforeW / SAMPLE_RATIO} radius={Radius.tile} />
        <Text style={styles.cap}>Before</Text>
        <Text style={styles.capSub}>1600 × 1100</Text>
      </View>
      <View style={[styles.divider, { height: h }]} />
      <View style={styles.col}>
        <Frame w={h * 0.8} h={h} radius={Radius.tile} />
        <Text style={styles.capAfter}>After</Text>
        <Text style={styles.capSub}>1080 × 1350</Text>
      </View>
      <View style={styles.col}>
        <Frame w={h * 0.5625} h={h} radius={Radius.tile} />
        <Text style={styles.capAfter}>After</Text>
        <Text style={styles.capSub}>1080 × 1920</Text>
      </View>
    </View>
  );
}

// Letters, not platform logos. Ratios match the matching size presets.
const PLATFORMS = [
  { badge: 'IG', ratio: '4:5', w: 4, h: 5 },
  { badge: 'TT', ratio: '9:16', w: 9, h: 16 },
  { badge: 'YT', ratio: '16:9', w: 16, h: 9 },
  { badge: 'Pin', ratio: '2:3', w: 2, h: 3 },
] as const;

function PlatformRow({ scale }: { scale: number }) {
  const max = 88 * scale;
  return (
    <View
      style={styles.visual}
      accessible
      accessibilityLabel="The sample photo fitted to four frame shapes: 4 by 5, 9 by 16, 16 by 9 and 2 by 3">
      {PLATFORMS.map((p) => {
        const k = max / Math.max(p.w, p.h);
        return (
          <View key={p.badge} style={styles.col}>
            <Frame w={p.w * k} h={p.h * k} />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{p.badge}</Text>
            </View>
            <Text style={styles.capSub}>{p.ratio}</Text>
          </View>
        );
      })}
    </View>
  );
}

const AI_TOOLS: { icon: IconName; name: string; note: string }[] = [
  { icon: 'upscale', name: 'Expand', note: 'Adds scenery around the edges' },
  { icon: 'images', name: 'Background', note: 'Replaces what is behind your subject' },
  { icon: 'trash', name: 'Remove', note: 'Erases what you don’t want' },
];

function AiTiles() {
  return (
    <View style={styles.tiles} accessible accessibilityLabel="AI tools: Expand, Background and Remove">
      {AI_TOOLS.map((t) => (
        <View key={t.name} style={styles.tile}>
          <View style={styles.tileIcon}>
            <Icon name={t.icon} size={22} />
          </View>
          <Text style={styles.tileName}>{t.name}</Text>
          <Text style={styles.tileNote}>{t.note}</Text>
        </View>
      ))}
    </View>
  );
}

export default function Onboarding() {
  const [index, setIndex] = useState(0);
  const { completeOnboarding } = useSession();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [plan, setPlan] = useState<PlanChoice>({ plan: 'pro', period: 'monthly' });
  const choosing = index === SLIDES.length;
  const slide = SLIDES[Math.min(index, SLIDES.length - 1)];
  const scale = Math.min(1, (width - Spacing.xl * 2) / VISUAL_BASE);

  /** Ends onboarding. Buying needs an account, so a paid choice waits until after sign-in. */
  const finish = (choice: PlanChoice | null) => {
    if (choice) writeWantedPlan(choice);
    else clearWantedPlan();
    track('plan_choice', { plan: choice?.plan ?? 'free' });
    completeOnboarding();
    router.replace('/sign-in');
  };

  const dots = (
    <View style={styles.dots} accessible role="img" aria-label={`Step ${index + 1} of ${STEPS}`}>
      {Array.from({ length: STEPS }, (_, i) => (
        <View key={i} style={[styles.dot, i === index && styles.dotOn]} />
      ))}
    </View>
  );

  if (choosing) {
    return (
      <Screen scroll style={styles.wrap}>
        <GlowLogo most={150} size={22} />
        <View style={styles.choose}>
          <Text style={styles.title} accessibilityRole="header">
            Choose your plan
          </Text>
          <PlanPicker value={plan} onChange={setPlan} />
          <View style={styles.paidOnly}>
            <Icon name="star" size={18} color={Colors.premium} />
            <Text style={styles.paidOnlyText}>
              Paid plans only: {PREMIUM_FEATURES}, some filters and themed borders, and batches over {TIERS.free.batchPhotos} photos. Whatever
              has a star is locked on Free.
            </Text>
          </View>
          <Text style={styles.finePrint}>
            Paid plans renew every {unitOf(plan.period)} until you cancel. You sign in first, and nothing is charged until you confirm.
          </Text>
        </View>
        {dots}
        <View style={styles.choices}>
          <Button label="Continue for free" variant="ghost" small onPress={() => finish(null)} />
          <Button label={`Choose ${TIERS[plan.plan].name}`} onPress={() => finish(plan)} style={styles.paid} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll style={styles.wrap}>
      <GlowLogo most={210} />
      <View style={styles.hero}>
        {index === 0 ? <BeforeAfter scale={scale} /> : index === 1 ? <PlatformRow scale={scale} /> : <AiTiles />}
        {/* Always mounted, so a screen reader hears the next slide's title and text when Next is pressed. */}
        <View style={styles.copy} accessibilityLiveRegion="polite">
          <Text style={styles.title} accessibilityRole="header">
            {slide.title}
          </Text>
          <Text style={styles.body}>{slide.body}</Text>
        </View>
      </View>
      {dots}
      <Button label="Next" onPress={() => setIndex(index + 1)} />
      <Text style={styles.tagline}>Easy Editing. Extraordinary Results.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'space-between', gap: Spacing.xl },
  // Grow, not flex: a short phone scrolls instead of letting the text run into the dots.
  hero: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.lg },
  choose: { flexGrow: 1, justifyContent: 'center', gap: Spacing.lg },
  paidOnly: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
  },
  paidOnlyText: { ...Type.small, color: Colors.cream, flex: 1, lineHeight: 22 },
  finePrint: { ...Type.small, color: Colors.muted, textAlign: 'center', lineHeight: 22 },
  choices: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  paid: { flexShrink: 1 },
  copy: { alignItems: 'center', gap: Spacing.lg },
  title: { ...Type.hero, color: Colors.cream, textAlign: 'center', marginTop: Spacing.lg },
  body: { ...Type.body, color: Colors.muted, textAlign: 'center', lineHeight: 26, maxWidth: 360 },
  visual: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: Spacing.md },
  col: { alignItems: 'center', gap: Spacing.xs },
  frame: { overflow: 'hidden', backgroundColor: Colors.raised, borderWidth: 1, borderColor: Colors.line },
  divider: { width: 1, backgroundColor: Colors.line, marginBottom: 40 },
  cap: { color: Colors.muted, fontSize: 14, fontWeight: '700', marginTop: Spacing.xs },
  capAfter: { color: Colors.glow, fontSize: 14, fontWeight: '700', marginTop: Spacing.xs },
  capSub: { color: Colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
  badge: {
    minWidth: 28,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  badgeText: { color: Colors.cream, fontSize: 13, fontWeight: '800' },
  tiles: { flexDirection: 'row', gap: Spacing.sm, alignSelf: 'stretch' },
  tile: {
    flex: 1,
    minHeight: 148,
    padding: Spacing.md,
    borderRadius: Radius.tile,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  tileName: { color: Colors.cream, fontSize: 16, fontWeight: '700' },
  tileNote: { color: Colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.line },
  dotOn: { backgroundColor: Colors.emberHot, width: 22 },
  tagline: { ...Type.small, color: Colors.muted, textAlign: 'center' },
});
