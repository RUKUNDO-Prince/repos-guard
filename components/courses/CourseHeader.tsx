import { View } from 'react-native';
import { Text } from '../shared/Text';
import { Card } from '../shared/Card';
import { ProgressIndicator } from './ProgressIndicator';

interface CourseHeaderProps {
  course: {
    title: string;
    description: string;
    progress?: number;
  };
}

export const CourseHeader = ({ course }: CourseHeaderProps) => {
  return (
    <Card className="m-4">
      <Text variant="h1" className="mb-2">{course.title}</Text>
      <Text className="mb-4">{course.description}</Text>
      {course.progress !== undefined && (
        <ProgressIndicator progress={course.progress} />
      )}
    </Card>
  );
};

// components/courses/ProgressIndicator.tsx
import { View } from 'react-native';
import { Text } from '../shared/Text';

interface ProgressIndicatorProps {
  progress: number;
}

export const ProgressIndicator = ({ progress }: ProgressIndicatorProps) => {
  return (
    <View className="w-full">
      <View className="h-2 bg-gray-200 rounded-full">
        <View 
          className="h-full bg-primary rounded-full" 
          style={{ width: `${progress}%` }} 
        />
      </View>
      <Text className="text-sm text-gray-600 mt-2">
        {progress}% Complete
      </Text>
    </View>
  );
};