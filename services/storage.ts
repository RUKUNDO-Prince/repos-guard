import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageService = {
  async saveCourse(courseData: any) {
    try {
      await AsyncStorage.setItem(
        `course_${courseData.id}`,
        JSON.stringify(courseData)
      );
    } catch (error) {
      console.error('Error saving course:', error);
    }
  },

  async getCourse(courseId: string) {
    try {
      const courseData = await AsyncStorage.getItem(`course_${courseId}`);
      return courseData ? JSON.parse(courseData) : null;
    } catch (error) {
      console.error('Error retrieving course:', error);
      return null;
    }
  }
};