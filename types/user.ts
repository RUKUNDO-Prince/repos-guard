export interface User {
  id: string;
  email: string;
  name: string;
  preferredLevel: "beginner" | "intermediate" | "advanced";
  createdAt: string;
}

export interface UserProgress {
  userId: string;
  completedLessons: string[];
  courseProgress: {
    [courseId: string]: {
      progress: number;
      lastAccessedAt: string;
    };
  };
}
