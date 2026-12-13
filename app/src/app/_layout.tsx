import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DataProvider } from '@/data/store';
import { SelectedDateProvider } from '@/features/common/hooks';
import { UndoProvider } from '@/features/common/Undo';
import { AiQueueRunner } from '@/features/fuel/AiQueueRunner';
import { HealthConnectOutbox } from '@/features/settings/HealthConnectOutbox';
import { ThemeProvider } from '@/ui/ThemeProvider';
import { useTheme } from '@/ui/theme';

function Splash({ error }: { error?: Error }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f3', padding: 24 }}>
      {error ? <Text style={{ color: '#b02a36', textAlign: 'center' }}>Repline couldn&apos;t open its database: {error.message}</Text> : <ActivityIndicator color="#a64e23" />}
    </View>
  );
}

function Navigator() {
  const t = useTheme();
  return (
    <>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <AiQueueRunner />
      <HealthConnectOutbox />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.colors.bg },
          headerTintColor: t.colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.colors.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="workout/[id]" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="routine/[id]" options={{ title: 'Routine' }} />
        <Stack.Screen name="history/[id]" options={{ title: 'Workout' }} />
        <Stack.Screen name="meal/new" options={{ title: 'Log a meal' }} />
        <Stack.Screen name="meal/[id]" options={{ title: 'Review meal' }} />
        <Stack.Screen name="checkin/[date]" options={{ title: 'Check in', presentation: 'modal' }} />
        <Stack.Screen name="settings/ai" options={{ title: 'AI estimates' }} />
        <Stack.Screen name="settings/import" options={{ title: 'Import from Hevy' }} />
        <Stack.Screen name="settings/about" options={{ title: 'About' }} />
        <Stack.Screen name="settings/licenses" options={{ title: 'Open-source licences' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <DataProvider fallback={(s) => <Splash error={s.error} />}>
        <ThemeProvider>
          <SelectedDateProvider>
            <UndoProvider>
              <Navigator />
            </UndoProvider>
          </SelectedDateProvider>
        </ThemeProvider>
      </DataProvider>
    </SafeAreaProvider>
  );
}
