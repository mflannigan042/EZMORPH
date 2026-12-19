import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

import { SideRail } from './SideRail';
import { useLayoutMode } from './useLayoutMode';
import type { NavId } from './nav';

/** Desktop: the side rail beside the page. Phone: the page alone. */
export function AppFrame({ active, project, children }: { active: NavId; project?: string | null; children: ReactNode }) {
  const mode = useLayoutMode();
  if (mode === 'phone') return <>{children}</>;
  return (
    <View style={styles.row}>
      <SideRail active={active} project={project} />
      <View style={styles.main}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', backgroundColor: Colors.ink },
  main: { flex: 1, minWidth: 0 },
});
