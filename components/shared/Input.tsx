import { TextInput, View, Text } from 'react-native';

interface InputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  placeholder?: string;
  secureTextEntry?: boolean;
}

export const Input = ({ label, value, onChangeText, error, placeholder, secureTextEntry }: InputProps) => (
  <View className="mb-4">
    <Text className="text-gray-700 mb-2">{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      secureTextEntry={secureTextEntry}
      className={`border rounded-lg px-3 py-2 ${error ? 'border-red-500' : 'border-gray-300'}`}
    />
    {error && <Text className="text-red-500 text-sm mt-1">{error}</Text>}
  </View>
);