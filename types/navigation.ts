export type RootStackParamList = {
  Home: undefined;
  Course: { id: string };
  Lesson: { courseId: string; lessonId: string };
  Profile: undefined;
  Settings: undefined;
};
