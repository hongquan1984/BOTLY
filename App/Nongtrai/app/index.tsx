import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { HerbGardenScreen } from '../src/ui/HerbGardenScreen';
import { mockGateway, PREVIEW_GROWTH_SECONDS } from '../src/ui/mockGateway';
import { useRouter } from 'expo-router';

export default function Index() {
  const router = useRouter();
  const previewMode = process.env.EXPO_PUBLIC_NONGTRAI_PREVIEW === '1';
  if (!previewMode) return <SafeAreaView style={styles.safe}><View style={styles.center}><Text style={styles.title}>Preview chưa được bật</Text><Text style={styles.body}>Nongtrai chỉ chạy trong chế độ preview được cấp phép.</Text><Text style={styles.code}>EXPO_PUBLIC_NONGTRAI_PREVIEW=1</Text></View></SafeAreaView>;
  return <HerbGardenScreen gateway={mockGateway} previewMode previewAdvance={{ seconds: PREVIEW_GROWTH_SECONDS, onPress: mockGateway.advancePreviewGrowth }}
    onBack={router.canGoBack() ? () => router.back() : undefined} />;
}

const styles = StyleSheet.create({ safe: { flex: 1, minHeight: '100vh' as any, backgroundColor: '#0B2728' }, center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 }, title: { color: '#F5F3E9', fontSize: 24, fontWeight: '900', textAlign: 'center' }, body: { color: '#B9C6B0', fontSize: 15, textAlign: 'center', marginTop: 12, lineHeight: 22 }, code: { color: '#9BD27D', fontWeight: '800', marginTop: 18, textAlign: 'center' } });
