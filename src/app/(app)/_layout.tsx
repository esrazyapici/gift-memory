import { Stack } from 'expo-router';

import { Brand } from '@/constants/theme';

export const unstable_settings = {
  initialRouteName: 'home',
};

export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Brand.cream } }} />;
}
