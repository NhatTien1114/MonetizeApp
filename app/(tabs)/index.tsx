import { Link } from "expo-router";
import { styled } from "nativewind";
import { Text } from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

export default function App() {
  return (
    <SafeAreaView className="flex-1 bg-background p-5">
      <Text className="text-5xl font-sans-extrabold text-primary">Home</Text>
      <Link href="/onboarding" className="mt-4 p-4 bg-primary text-white rounded  font-sans-bold">Go to Onboarding</Link>
      <Link href="/(auth)/sign-in" className="mt-4 p-4 bg-primary text-white rounded font-sans-bold">Go to Sign in</Link>
      <Link href="/(auth)/sign-up" className="mt-4 p-4 bg-primary text-white rounded font-sans-bold">Go to Sign up</Link>
    </SafeAreaView>
  );
}
