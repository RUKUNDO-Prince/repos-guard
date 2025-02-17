import { View, ActivityIndicator } from 'react-native';
import { Colors } from '../../constants/Colors';

export const LoadingScreen = () => (
  <View className="flex-1 items-center justify-center">
    <ActivityIndicator size="large" color={Colors.primary} />
  </View>
);