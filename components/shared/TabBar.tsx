import { View, TouchableOpacity } from 'react-native';

export const TabBar = ({ tabs, currentTab, onTabChange }) => (
  <View className="flex-row mb-6">
    {tabs.map((tab) => (
      <TouchableOpacity
        key={tab}
        onPress={() => onTabChange(tab)}
        className={`flex-1 py-2 ${
          currentTab === tab ? 'border-b-2 border-primary' : ''
        }`}
      >
        <Text
          className={`text-center ${
            currentTab === tab ? 'text-primary' : 'text-gray-500'
          }`}
        >
          {tab.charAt(0).toUpperCase() + tab.slice(1)}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
);