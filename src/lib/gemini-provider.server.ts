// Talks directly to Google's Gemini API with your own key — no Lovable gateway involved.
import { createGoogleGenerativeAI } from "@ai-sdk/google";

export function createGeminiProvider(apiKey: string) {
  return createGoogleGenerativeAI({ apiKey });
}
