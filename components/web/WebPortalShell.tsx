import type { PropsWithChildren } from 'react';
import { View, StyleSheet } from 'react-native';

export interface WebPortalShellProps extends PropsWithChildren {
  sectionTitle?: string;
  subtitle?: string;
  fullBleed?: boolean;
}

export default function WebPortalShell({ children }: WebPortalShellProps) {
  return <View style={styles.container}>{children}</View>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
