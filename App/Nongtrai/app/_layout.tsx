import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById('root');
    const previous = {
      htmlHeight: html.style.height,
      bodyMargin: body.style.margin,
      bodyMinHeight: body.style.minHeight,
      bodyBackground: body.style.backgroundColor,
      rootMinHeight: root?.style.minHeight ?? '',
      rootBackground: root?.style.backgroundColor ?? '',
    };
    html.style.height = '100%';
    body.style.margin = '0';
    body.style.minHeight = '100vh';
    body.style.backgroundColor = '#0B2728';
    if (root) {
      root.style.minHeight = '100vh';
      root.style.backgroundColor = '#0B2728';
    }
    return () => {
      html.style.height = previous.htmlHeight;
      body.style.margin = previous.bodyMargin;
      body.style.minHeight = previous.bodyMinHeight;
      body.style.backgroundColor = previous.bodyBackground;
      if (root) {
        root.style.minHeight = previous.rootMinHeight;
        root.style.backgroundColor = previous.rootBackground;
      }
    };
  }, []);
  return <View style={styles.root}><Stack screenOptions={{ headerShown: false, contentStyle: styles.screen }} /></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: '100vh' as any, backgroundColor: '#0B2728' },
  screen: { flex: 1, minHeight: '100vh' as any, backgroundColor: '#0B2728' },
});
