import { GoogleGenerativeAI } from "@google/generative-ai"

// Initialize the Google Generative AI with your API key
const genAI = new GoogleGenerativeAI("AIzaSyBZWL3NUFu0FKtSZsfZQXpjtltmLN3XrBs")

interface Lesson {
  content: string
  questions: Array<{
    question: string
    options: string[]
    correctAnswer: number
  }>
}

function sanitizeJsonString(str: string): string {
  // Remove control characters and other non-printable characters
  return str
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, "")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
}

export async function generateLesson(topic: string, level: string): Promise<Lesson> {
  const model = genAI.getGenerativeModel({ model: "gemini-pro" })

  const prompt = `Create a Kinyarwanda language lesson on the topic "${topic}" for a ${level} level learner. 
  Include vocabulary, phrases, and a short exercise. 
  Format the response as a JSON object with the following structure:
  {
    "content": "Lesson content here...",
    "questions": [
      {
        "question": "Question text here...",
        "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
        "correctAnswer": 0
      },
      // More questions...
    ]
  }
  Ensure the response is valid JSON and follows this exact structure. Do not include any text outside of this JSON structure.`

  try {
    const result = await model.generateContent(prompt)
    const response = await result.response
    let text = response.text()

    console.log("Raw AI response:", text) // Log the raw response for debugging

    // Sanitize the response
    text = sanitizeJsonString(text)
    console.log("Sanitized AI response:", text) // Log the sanitized response

    // Attempt to parse the JSON response
    let lessonData: Lesson
    try {
      lessonData = JSON.parse(text)
    } catch (parseError) {
      console.error("JSON Parse error:", parseError)
      throw new Error(`Failed to parse AI response as JSON: ${parseError.message}`)
    }

    // Validate the structure
    if (!lessonData.content || !Array.isArray(lessonData.questions) || lessonData.questions.length === 0) {
      throw new Error("Invalid lesson data structure: missing content or questions")
    }

    // Validate each question
    lessonData.questions.forEach((question, index) => {
      if (
        !question.question ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        typeof question.correctAnswer !== "number"
      ) {
        throw new Error(`Invalid question structure at index ${index}`)
      }
    })

    return lessonData
  } catch (error) {
    console.error("Error generating lesson:", error)
    // Return a more informative error message
    return {
      content: `Failed to generate lesson content. Error: ${error.message}. Please try again later.`,
      questions: [],
    }
  }
}