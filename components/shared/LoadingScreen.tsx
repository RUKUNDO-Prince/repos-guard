import { View, ActivityIndicator } from 'react-native';

export const LoadingScreen = () => (
  <View className="flex-1 items-center justify-center">
    <ActivityIndicator size="large" color="#4F46E5" />
  </View>
);