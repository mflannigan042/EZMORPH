import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';

import { Icon } from './Icon';

/**
 * The gold star on a tool that needs a paid plan, with a padlock while it is locked. Decorative: say it in the button's
 * label. `corners` puts the padlock in the button's left corner and the star in its right, clear of a centered icon.
 */
export function PremiumMark({ locked, size = 14, corners = false, style }: { locked: boolean; size?: number; corners?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.row, corners && styles.corners, style]} pointerEvents="none" aria-hidden>
      {locked ? <Icon name="lock" size={size} color={Colors.control} /> : corners ? <View /> : null}
      <Icon name="star" size={size} color={Colors.premium} />
    </View>
  );
}

/** A tool button's spoken name, with what the star and padlock mean. */
export const premiumLabel = (label: string, premium: boolean, locked: boolean): string =>
  !premium ? label : locked ? `${label}. Locked, paid plans only` : `${label}. Premium`;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  corners: { position: 'absolute', top: 4, left: 4, right: 4, justifyContent: 'space-between' },
});
