import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { RootStackParamList } from './src/navigation/types';
import { PresetsProvider } from './src/presets/PresetsContext';
import { EditPresetScreen } from './src/screens/EditPresetScreen';
import { PresetsScreen } from './src/screens/PresetsScreen';
import { TimerScreen } from './src/screens/TimerScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

// 画面の配色を背景(#1f1d2b)に合わせたダークテーマ
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#1f1d2b',
    card: '#1f1d2b',
    text: '#ffffff',
    primary: '#ec5f59',
    border: '#2a2838',
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <PresetsProvider>
        <NavigationContainer theme={navTheme}>
          <Stack.Navigator
            screenOptions={{
              headerTintColor: '#ec5f59',
              headerTitleStyle: { color: '#ffffff' },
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
