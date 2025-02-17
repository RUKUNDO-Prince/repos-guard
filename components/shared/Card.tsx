import { View } from 'react-native';

export const Card = ({ children, className = '' }) => (
  <View className={`bg-white rounded-xl p-4 shadow-sm ${className}`}>
    {children}
  </View>
);