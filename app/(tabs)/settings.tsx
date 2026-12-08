import { styled } from "nativewind";
import { Text } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);
const Settings = () => {
    return (
        <SafeAreaView className="bg-background p-5 flex-1">
            <Text>first</Text>
        </SafeAreaView>
    )
}

export default Settings