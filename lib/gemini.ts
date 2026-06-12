import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || "MOCK_KEY";

// Initialize Gemini SDK with custom user agent telemetry header
export const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export const hasGeminiKey = () => {
  return !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY";
};
