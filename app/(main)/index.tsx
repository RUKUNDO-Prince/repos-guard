import { View, ScrollView } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ApiService } from '../../services/api';
import { Card } from '../../components/shared/Card';
import { Text } from '../../components/shared/Text';
import { CourseCard } from '../../components/courses/CourseCard';
import { ProgressIndicator } from '../../components/courses/ProgressIndicator';

export default function HomeScreen() {
  const { data: recommendedCourses } = useQuery({
    queryKey: ['courses', 'recommended'],
    queryFn: () => ApiService.get('/courses/recommended'),
  });

  const { data: userProgress } = useQuery({
    queryKey: ['progress'],
    queryFn: () => ApiService.get('/user/progress'),
  });

  return (
    <ScrollView className="flex-1 bg-background p-4">
      <Text variant="h1" className="mb-6">Welcome back!</Text>
      
      <Card className="mb-6">
        <Text variant="h2" className="mb-4">Your Progress</Text>
        <ProgressIndicator 
          progress={userProgress?.overallProgress || 0}
          className="mb-4"
        />
        <Text>
          {userProgress?.streak || 0} day streak! Keep it up!
        </Text>
      </Card>

      <Text variant="h2" className="mb-4">Recommended Courses</Text>
      {recommendedCourses?.map((course) => (
        <CourseCard 
          key={course.id}
          course={course}
          onPress={() => router.push(`/courses/${course.id}`)}
        />
      ))}
    </ScrollView>
  );
}