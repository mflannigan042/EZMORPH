import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Type } from '@/constants/theme';

import { HoverPressable } from './HoverPressable';
import { Icon } from './Icon';

/**
 * A box to tick, with its text beside it. The text toggles it too, but isn't inside the control, so links in the text
 * keep working and a screen reader hears `label` once.
 */
export function Checkbox({
  checked,
  onChange,
  label,
  children,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The whole text as plain words, for screen readers. */
  label: string;
  children: ReactNode;
  disabled?: boolean;
}) {
  const toggle = () => onChange(!checked);
  // On the web only buttons answer to the space bar by themselves.
  const keys =
    Platform.OS === 'web'
      ? {
          onKeyDown: (event: unknown) => {
            const e = event as KeyboardEvent;
            if (e.key !== ' ' || disabled) return;
            e.preventDefault();
            toggle();
          },
        }
      : null;
  return (
    <View style={styles.row}>
      <HoverPressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked, disabled }}
        aria-checked={checked}
        disabled={disabled}
        onPress={toggle}
        style={styles.target}
        {...keys}>
        <View style={[styles.box, checked && styles.boxOn]}>{checked ? <Icon name="check" size={18} color={Colors.onChipOn} /> : null}</View>
      </HoverPressable>
      <Text style={styles.text} onPress={disabled ? undefined : toggle}>
        {children}
      </Text>
    </View>
  );
}

/** A link inside a box's text. Pressing it opens the page and leaves the box as it was. */
export function CheckboxLink({ href, children }: { href: Href; children: string }) {
  return (
    <Link href={href} style={styles.link} onPress={(e) => e.stopPropagation()}>
      {children}
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xs, alignSelf: 'stretch' },
  target: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  box: {
    width: 26,
    height: 26,
    borderRadius: Radius.sm,
    borderWidth: 2,
    borderColor: Colors.control,
    backgroundColor: Colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { borderColor: Colors.chipOn, backgroundColor: Colors.chipOn },
  link: { textDecorationLine: 'underline' },
  text: { ...Type.body, color: Colors.cream, flex: 1, lineHeight: 24, paddingTop: 10 },
});
