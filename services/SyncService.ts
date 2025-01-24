import * as NetInfo from "@react-native-community/netinfo";
import { getData, saveData } from "./StorageService";
import { getCourseProgress, saveLessonProgress } from "./ProgressService";

export async function syncData() {
  const netInfoState = await NetInfo.fetch();
  const isConnected = netInfoState.isConnected;

  if (!isConnected) {
    console.log("No internet connection. Sync aborted.");
    return;
  }

  try {
    // Sync course data
    const courses = await getData("courses");
    if (courses) {
      // TODO: Implement API call to sync courses with server
      console.log("Syncing courses...");
    }

    // Sync lesson progress
    const allCourses = courses || [];
    for (const course of allCourses) {
      const progress = await getCourseProgress(course.id);
      if (progress.length > 0) {
        // TODO: Implement API call to sync progress with server
        console.log(`Syncing progress for course ${course.id}...`);
      }
    }

    console.log("Sync completed successfully.");
  } catch (error) {
    console.error("Error during sync:", error);
  }
}

export function setupAutoSync(interval = 1000 * 60 * 60) {
  // Default: every hour
  setInterval(syncData, interval);
}