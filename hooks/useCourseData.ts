import { useQuery, useMutation } from '@tanstack/react-query';
import { StorageService } from '../services/storage';

export function useCourseData(courseId: string) {
  return useQuery({
    queryKey: ['course', courseId],
    queryFn: async () => {
      // Try to get from local storage first
      const cached = await StorageService.getData(`course_${courseId}`);
      if (cached) return cached;
      
      // If not in cache, fetch from API and store
      const response = await fetch(`/api/courses/${courseId}`);
      const data = await response.json();
      await StorageService.saveData(`course_${courseId}`, data);
      return data;
    },
  });
}