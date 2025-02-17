import { View, Text, TouchableOpacity } from 'react-native';
import { Card } from '../shared/Card';

export function LessonCard({ lesson, onPress }) {
  return (
    <TouchableOpacity onPress={onPress}>
      <Card className="mb-3">
        <View className="flex-row justify-between items-center">
          <View className="flex-1">
            <Text className="text-lg font-medium">{lesson.title}</Text>
            <Text className="text-gray-600 mt-1">{lesson.duration} minutes</Text>
          </View>
          <View className={`h-8 w-8 rounded-full ${
            lesson.completed ? 'bg-green-500' : 'bg-gray-200'
          } items-center justify-center`}>
            {lesson.completed && <CheckIcon className="text-white" />}
          </View>
        </View>
      </Card>
    </TouchableOpacity>
  );
}