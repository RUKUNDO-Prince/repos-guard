import AsyncStorage from '@react-native-async-storage/async-storage';
import { Course, Lesson, UserProgress } from '../types';

export const StorageService = {
  async saveUserProgress(userId: string, progress: UserProgress) {
    await AsyncStorage.setItem(`progress_${userId}`, JSON.stringify(progress));
  },

  async getUserProgress(userId: string): Promise<UserProgress | null> {
    const data = await AsyncStorage.getItem(`progress_${userId}`);
    return data ? JSON.parse(data) : null;
  },

  async saveCourse(course: Course) {
    await AsyncStorage.setItem(`course_${course.id}`, JSON.stringify(course));
  },

  async getCourse(courseId: string): Promise<Course | null> {
    const data = await AsyncStorage.getItem(`course_${courseId}`);
    return data ? JSON.parse(data) : null;
  },
};