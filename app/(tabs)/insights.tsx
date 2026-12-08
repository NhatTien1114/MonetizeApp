import { styled } from "nativewind";
import { Text } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);
const Insights = () => {
    return (
        <SafeAreaView className="bg-background p-5 flex-1">
            <Text>Insights</Text>
        </SafeAreaView>
    )
}

export default Insights