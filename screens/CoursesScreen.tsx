import React from "react"
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from "react-native"
import { useNavigation } from "@react-navigation/native"
import { Ionicons } from "@expo/vector-icons"
import { theme } from "../theme/theme"

const courses = [
  { id: "1", title: "Beginner Kinyarwanda", topic: "Greetings", level: "beginner" },
  { id: "2", title: "Intermediate Phrases", topic: "Daily Conversations", level: "intermediate" },
  { id: "3", title: "Advanced Conversation", topic: "Cultural Expressions", level: "advanced" },
]

export default function CoursesScreen() {
  const navigation = useNavigation()

  const renderCourseItem = ({ item }) => (
    <TouchableOpacity
      style={styles.courseItem}
      onPress={() =>
        navigation.navigate(
          "Lesson" as never,
          {
            courseId: item.id,
            topic: item.topic,
            level: item.level,
          } as never,
        )
      }
    >
      <View style={styles.courseContent}>
        <Text style={styles.courseTitle}>{item.title}</Text>
        <Text style={styles.courseTopic}>{item.topic}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color={theme.colors.primary} />
    </TouchableOpacity>
  )

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Available Courses</Text>
      <FlatList data={courses} renderItem={renderCourseItem} keyExtractor={(item) => item.id} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: theme.spacing.medium,
    backgroundColor: theme.colors.background,
  },
  header: {
    fontSize: theme.fontSizes.extraLarge,
    fontWeight: "bold",
    marginBottom: theme.spacing.large,
    color: theme.colors.text,
  },
  courseItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.colors.secondary,
    padding: theme.spacing.medium,
    borderRadius: 10,
    marginBottom: theme.spacing.medium,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  courseContent: {
    flex: 1,
  },
  courseTitle: {
    fontSize: theme.fontSizes.large,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: theme.spacing.small,
  },
  courseTopic: {
    fontSize: theme.fontSizes.medium,
    color: theme.colors.primary,
  },
})

