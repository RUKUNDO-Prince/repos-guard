import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
if (!apiKey) {
  throw new Error("EXPO_PUBLIC_GEMINI_API_KEY is not defined");
}
const genAI = new GoogleGenerativeAI(apiKey);

export const GeminiService = {
  async generateLesson(topic: string, level: 'beginner' | 'intermediate' | 'advanced') {
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });
    const prompt = `
      Create a Kinyarwanda language lesson about ${topic} for ${level} level learners.
      Include:
      - Vocabulary (5-7 words)
      - Grammar explanation
      - Example sentences
      - Practice exercises
      Format the response in JSON.
    `;
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return JSON.parse(response.text());
  },
};