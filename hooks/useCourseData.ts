import { useQuery, useMutation } from '@tanstack/react-query';
import { StorageService } from '../services/storage';
import { ApiService } from '../services/api';
import { Course } from '../types/course';

export function useCourseData(courseId: string) {
  return useQuery<Course>({
    queryKey: ['course', courseId],
    queryFn: async () => {
      // Try to get from local storage first
      const cached = await StorageService.getCourse(courseId);
      if (cached) return cached;

      // If not in cache, fetch from API
      const course = await ApiService.get(`/courses/${courseId}`);
      await StorageService.saveCourse(course);
      return course;
    },
  });
}