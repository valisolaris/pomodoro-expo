import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { RootStackParamList } from './src/navigation/types';
import { PresetsProvider } from './src/presets/PresetsContext';
import { EditPresetScreen } from './src/screens/EditPresetScreen';
import { PresetsScreen } from './src/screens/PresetsScreen';
import { TimerScreen } from './src/screens/TimerScreen';
import { colors } from './src/theme/colors';

const Stack = createNativeStackNavigator<RootStackParamList>();

// 画面の配色を背景に合わせたダークテーマ(色値は colors トークンを参照)
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
    text: colors.textPrimary,
    primary: colors.work,
    border: colors.surface,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <PresetsProvider>
        <NavigationContainer theme={navTheme}>
          <Stack.Navigator
            screenOptions={{
              headerTintColor: colors.work,
              headerTitleStyle: { color: colors.textPrimary },
            }}
          >
            <Stack.Screen name="Timer" component={TimerScreen} />
            <Stack.Screen
              name="Presets"
              component={PresetsScreen}
              options={{ title: 'プリセット' }}
            />
            <Stack.Screen name="EditPreset" component={EditPresetScreen} />
          </Stack.Navigator>
        </NavigationContainer>
        <StatusBar style="light" />
      </PresetsProvider>
    </SafeAreaProvider>
  );
}
