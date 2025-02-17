export interface Course {
  id: string;
  title: string;
  description: string;
  level: "beginner" | "intermediate" | "advanced";
  lessons: Lesson[];
  totalDuration: number;
  createdAt: string;
  updatedAt: string;
}

export interface Lesson {
  id: string;
  courseId: string;
  title: string;
  content: {
    vocabulary: VocabularyItem[];
    grammar: string;
    examples: string[];
    exercises: Exercise[];
  };
  duration: number;
  order: number;
}

export interface VocabularyItem {
  word: string;
  translation: string;
  pronunciation: string;
}

export interface Exercise {
  id: string;
  type: "multiple_choice" | "fill_in_blank" | "translation";
  question: string;
  options?: string[];
  correctAnswer: string;
}
