import { GoogleGenerativeAI } from "@google/generative-ai"

// Initialize the Google Generative AI with your API key
const genAI = new GoogleGenerativeAI("AIzaSyBZWL3NUFu0FKtSZsfZQXpjtltmLN3XrBs")

export async function generateLesson(topic: string, level: string): Promise<string> {
  const model = genAI.getGenerativeModel({ model: "gemini-pro" })

  const prompt = `Create a Kinyarwanda language lesson on the topic "${topic}" for a ${level} level learner. Include vocabulary, phrases, and a short exercise.`

  const result = await model.generateContent(prompt)
  const response = await result.response
  const text = response.text()

  return text
}

