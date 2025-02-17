import { View, ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useCourseData } from '../../../hooks/useCourseData';
import { Card } from '../../../components/shared/Card';
import { Button } from '../../../components/shared/Button';

export default function CourseScreen() {
  const { id } = useLocalSearchParams();
  const { data: course, isLoading } = useCourseData(id as string);

  if (isLoading) {
    return <SkeletonLoader />;
  }

  return (
    <ScrollView className="flex-1 bg-background p-4">
      <Card className="mb-4">
        <Text className="text-xl font-bold mb-2">{course.title}</Text>
        <Text className="text-gray-600 mb-4">{course.description}</Text>
        <ProgressIndicator progress={course.progress} />
      </Card>
      
      <View className="mt-4">
        {course.lessons.map((lesson) => (
          <LessonCard
            key={lesson.id}
            lesson={lesson}
            onPress={() => router.push(`/lessons/${lesson.id}`)}
          />
        ))}
      </View>
    </ScrollView>
  );
}