import { View } from 'react-native';

export interface WebPortalHeaderProps {
  variant?: 'landing' | 'portal' | 'auth';
  activeNav?: string;
  onOpenSection?: (sectionId: string) => void;
}

export default function WebPortalHeader(_props: WebPortalHeaderProps) {
  return <View />;
}
