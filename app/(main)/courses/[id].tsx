import { View, ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useCourseData } from '../../../hooks/useCourseData';
import { CourseHeader } from '../../../components/courses/CourseHeader';
import { LoadingScreen } from '../../../components/shared/LoadingScreen';

export default function CourseScreen() {
  const { id } = useLocalSearchParams();
  const { data: course, isLoading } = useCourseData(id as string);

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <ScrollView className="flex-1 bg-background">
      <CourseHeader course={course} />
      
      <View className="p-4">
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