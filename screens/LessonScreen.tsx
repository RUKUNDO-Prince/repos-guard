import React, { useState, useEffect, useCallback } from "react"
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert } from "react-native"
import { useRoute, useNavigation } from "@react-navigation/native"
import { generateLesson } from "../services/AIService"
import { saveData, getData } from "../services/StorageService"
import { saveLessonProgress, getLessonProgress } from "../services/ProgressService"
import { theme } from "../theme/theme"

interface Question {
  question: string
  options: string[]
  correctAnswer: number
}

export default function LessonScreen() {
  const route = useRoute()
  const { courseId, topic, level } = route.params as { courseId: string; topic: string; level: string }
  const [lessonContent, setLessonContent] = useState<string | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [quizCompleted, setQuizCompleted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const navigation = useNavigation()

  const fetchLesson = useCallback(async () => {
    setLoading(true)
    setError(null)
    const cachedLesson = await getData(`lesson_${courseId}`)
    const progress = await getLessonProgress(courseId, topic)

    if (
      cachedLesson &&
      cachedLesson.content &&
      Array.isArray(cachedLesson.questions) &&
      cachedLesson.questions.length > 0
    ) {
      setLessonContent(cachedLesson.content)
      setQuestions(cachedLesson.questions)
      if (progress) {
        setQuizCompleted(progress.completed)
        setScore(progress.score)
      }
    } else {
      try {
        const generatedLesson = await generateLesson(topic, level)
        if (generatedLesson.content.startsWith("Failed to generate lesson content")) {
          throw new Error(generatedLesson.content)
        }
        setLessonContent(generatedLesson.content)
        setQuestions(generatedLesson.questions)
        await saveData(`lesson_${courseId}`, generatedLesson)
      } catch (error) {
        console.error("Error generating lesson:", error)
        setError(error.message)
        Alert.alert("Error", "Failed to generate lesson. Please try again later.")
      }
    }
    setLoading(false)
  }, [courseId, topic, level])

  useEffect(() => {
    fetchLesson()
  }, [fetchLesson])

  const handleAnswerSelect = (answerIndex: number) => {
    setSelectedAnswer(answerIndex)
  }

  const handleNextQuestion = () => {
    if (selectedAnswer === questions[currentQuestionIndex].correctAnswer) {
      setScore(score + 1)
    }

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1)
      setSelectedAnswer(null)
    } else {
      setQuizCompleted(true)
      saveLessonProgress({
        courseId,
        lessonId: topic,
        completed: true,
        score: score + (selectedAnswer === questions[currentQuestionIndex].correctAnswer ? 1 : 0),
      })
    }
  }

  const handleFinish = () => {
    navigation.goBack()
  }

  const handleRetry = () => {
    fetchLesson()
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Generating your personalized lesson...</Text>
      </View>
    )
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (!lessonContent || questions.length === 0) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Failed to load lesson content.</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Lesson: {topic}</Text>
      <Text style={styles.content}>{lessonContent}</Text>

      <View style={styles.quizContainer}>
        <Text style={styles.quizHeader}>Quiz</Text>
        {!quizCompleted ? (
          <>
            <Text style={styles.question}>{questions[currentQuestionIndex].question}</Text>
            {questions[currentQuestionIndex].options.map((option, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.option, selectedAnswer === index && styles.selectedOption]}
                onPress={() => handleAnswerSelect(index)}
              >
                <Text style={styles.optionText}>{option}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.nextButton, !selectedAnswer && styles.disabledButton]}
              onPress={handleNextQuestion}
              disabled={selectedAnswer === null}
            >
              <Text style={styles.nextButtonText}>
                {currentQuestionIndex === questions.length - 1 ? "Finish" : "Next"}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.resultContainer}>
            <Text style={styles.resultText}>Quiz Completed!</Text>
            <Text style={styles.scoreText}>
              Your Score: {score}/{questions.length}
            </Text>
            <TouchableOpacity style={styles.finishButton} onPress={handleFinish}>
              <Text style={styles.finishButtonText}>Finish Lesson</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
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
    marginBottom: theme.spacing.medium,
    color: theme.colors.text,
  },
  content: {
    fontSize: theme.fontSizes.medium,
    lineHeight: 24,
    marginBottom: theme.spacing.large,
    color: theme.colors.text,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.background,
  },
  loadingText: {
    marginTop: theme.spacing.medium,
    fontSize: theme.fontSizes.medium,
    color: theme.colors.text,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.background,
    padding: theme.spacing.large,
  },
  errorText: {
    fontSize: theme.fontSizes.medium,
    color: theme.colors.text,
    marginBottom: theme.spacing.large,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.medium,
    borderRadius: 5,
  },
  retryButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSizes.medium,
    fontWeight: "bold",
  },
  quizContainer: {
    marginTop: theme.spacing.large,
  },
  quizHeader: {
    fontSize: theme.fontSizes.large,
    fontWeight: "bold",
    marginBottom: theme.spacing.medium,
    color: theme.colors.primary,
  },
  question: {
    fontSize: theme.fontSizes.medium,
    fontWeight: "bold",
    marginBottom: theme.spacing.medium,
    color: theme.colors.text,
  },
  option: {
    backgroundColor: theme.colors.secondary,
    padding: theme.spacing.medium,
    borderRadius: 5,
    marginBottom: theme.spacing.small,
  },
  selectedOption: {
    backgroundColor: theme.colors.primary,
  },
  optionText: {
    fontSize: theme.fontSizes.medium,
    color: theme.colors.text,
  },
  nextButton: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.medium,
    borderRadius: 5,
    alignItems: "center",
    marginTop: theme.spacing.medium,
  },
  disabledButton: {
    opacity: 0.5,
  },
  nextButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSizes.medium,
    fontWeight: "bold",
  },
  resultContainer: {
    alignItems: "center",
  },
  resultText: {
    fontSize: theme.fontSizes.large,
    fontWeight: "bold",
    marginBottom: theme.spacing.small,
    color: theme.colors.primary,
  },
  scoreText: {
    fontSize: theme.fontSizes.medium,
    color: theme.colors.text,
  },
  finishButton: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.medium,
    borderRadius: 5,
    alignItems: "center",
    marginTop: theme.spacing.large,
  },
  finishButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSizes.medium,
    fontWeight: "bold",
  },
})

