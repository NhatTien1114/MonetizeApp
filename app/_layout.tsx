import '@/global.css';
import { Stack } from "expo-router";

export const unstable_settings = {
  anchor: "(tabs)/index",
};

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)/index" />
    </Stack>
  );
}
