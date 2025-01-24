import AsyncStorage from "@react-native-async-storage/async-storage"

interface LessonProgress {
  courseId: string
  lessonId: string
  completed: boolean
  score: number
}

export async function saveLessonProgress(progress: LessonProgress): Promise<void> {
  try {
    const key = `progress_${progress.courseId}_${progress.lessonId}`
    await AsyncStorage.setItem(key, JSON.stringify(progress))
  } catch (e) {
    console.error("Error saving lesson progress", e)
  }
}

export async function getLessonProgress(courseId: string, lessonId: string): Promise<LessonProgress | null> {
  try {
    const key = `progress_${courseId}_${lessonId}`
    const progress = await AsyncStorage.getItem(key)
    return progress ? JSON.parse(progress) : null
  } catch (e) {
    console.error("Error getting lesson progress", e)
    return null
  }
}

export async function getCourseProgress(courseId: string): Promise<LessonProgress[]> {
  try {
    const keys = await AsyncStorage.getAllKeys()
    const progressKeys = keys.filter((key) => key.startsWith(`progress_${courseId}_`))
    const progressValues = await AsyncStorage.multiGet(progressKeys)
    return progressValues.map(([_, value]) => JSON.parse(value))
  } catch (e) {
    console.error("Error getting course progress", e)
    return []
  }
}

