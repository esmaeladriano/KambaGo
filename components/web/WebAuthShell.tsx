import type { PropsWithChildren } from 'react';
import { View, StyleSheet } from 'react-native';

export default function WebAuthShell({ children }: PropsWithChildren) {
  return <View style={styles.container}>{children}</View>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
