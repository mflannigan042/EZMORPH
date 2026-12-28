import { Link, useRouter, type Href } from 'expo-router';
import { Fragment } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { GlowLogo } from '@/components/LogoGlow';
import { Screen } from '@/components/ui';
import { LEGAL_UPDATED, SUPPORT_EMAIL } from '@/constants/legal';
import { Colors, Spacing, Type } from '@/constants/theme';
import type { LegalBlock } from '@/content/legal';

/** Renders text, turning the support email address into a tappable mailto link. */
function WithEmail({ text }: { text: string }) {
  const parts = text.split(SUPPORT_EMAIL);
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && (
            <Text
              style={styles.link}
              accessibilityRole="link"
              onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
              {SUPPORT_EMAIL}
            </Text>
          )}
        </Fragment>
      ))}
    </>
  );
}

/** Back to wherever the reader came from, or to the start of the app on a direct visit. */
function useClose() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

/** A public, readable page of plain-language legal or help text. */
export function LegalPage({
  title,
  blocks,
  showUpdated = true,
}: {
  title: string;
  blocks: LegalBlock[];
  showUpdated?: boolean;
}) {
  const close = useClose();
  return (
    <Screen scroll style={styles.wrap}>
      <View style={styles.top}>
        <GlowLogo size={18} flat />
        <IconButton icon="close" label="Close" onPress={close} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {showUpdated && <Text style={styles.updated}>Last updated {LEGAL_UPDATED}</Text>}
      {blocks.map((block, i) => (
        <View key={i} style={[styles.block, i > 0 && styles.blockRule]}>
          {block.heading && (
            <Text style={styles.heading} accessibilityRole="header">
              {block.heading}
            </Text>
          )}
          {block.paragraphs?.map((p, j) => (
            <Text key={`p${j}`} style={styles.body}>
              <WithEmail text={p} />
            </Text>
          ))}
          {block.bullets?.map((b, j) => (
            <View key={`b${j}`} style={styles.bulletRow}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={[styles.body, styles.bulletText]}>
                <WithEmail text={b} />
              </Text>
            </View>
          ))}
        </View>
      ))}
      <LegalLinks />
    </Screen>
  );
}

const LINKS: { href: Href; label: string }[] = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/support', label: 'Support' },
];

/** Small footer row linking to the Terms, Privacy Policy and Support pages. */
export function LegalLinks() {
  return (
    <View style={styles.links} accessibilityRole="navigation">
      {LINKS.map((l, i) => (
        <Fragment key={l.label}>
          {i > 0 && <Text style={styles.sep}>·</Text>}
          <Link href={l.href} style={styles.footerLink}>
            {l.label}
          </Link>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...Type.title, color: Colors.cream, marginTop: Spacing.md },
  updated: { ...Type.small, color: Colors.muted },
  block: { gap: Spacing.sm, marginTop: Spacing.sm },
  blockRule: { borderTopWidth: 1, borderTopColor: Colors.line, paddingTop: Spacing.lg },
  heading: { color: Colors.cream, fontSize: 17, fontWeight: '700' },
  body: { ...Type.body, color: Colors.cream, opacity: 0.9, lineHeight: 23 },
  bulletRow: { flexDirection: 'row', gap: Spacing.sm, paddingLeft: Spacing.xs },
  bulletDot: { ...Type.body, color: Colors.muted, lineHeight: 23 },
  bulletText: { flex: 1 },
  link: { color: Colors.cream, textDecorationLine: 'underline' },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  sep: { color: Colors.muted },
  // 44 px tall so a thumb can hit it (the tap area is the whole box, not just the letters).
  footerLink: { ...Type.small, color: Colors.muted, textDecorationLine: 'underline', minHeight: 44, minWidth: 44, textAlign: 'center', lineHeight: 44, paddingHorizontal: Spacing.xs },
});
