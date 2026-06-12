import { VercelRequest, VercelResponse } from "@vercel/node";
import { getPredictionById, updatePredictionFeedback, saveFeedback, saveSample } from "../lib/db.ts";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    const { predictionId, isCorrect, correctLabel, feedbackText } = req.body;
    if (!predictionId) {
      return res.status(400).json({ error: "Missing evaluation prediction ID" });
    }

    const idNum = Number(predictionId);
    const status = isCorrect ? "correct" : "incorrect";
    const timestamp = new Date().toISOString();

    // Update predictions log in-memory/file
    const updated = await updatePredictionFeedback(idNum, status, correctLabel || "");
    if (!updated) {
      return res.status(404).json({ error: "Prediction not found" });
    }

    // Save into user feedback
    await saveFeedback({
      predictionId: idNum,
      isCorrect: isCorrect ? 1 : 0,
      correctLabel: correctLabel || "",
      feedbackText: feedbackText || "",
      timestamp
    });

    // If prediction is incorrect, store image inside custom training samples mistakes dataset automatically
    const predItem = await getPredictionById(idNum);
    if (predItem && !isCorrect) {
      await saveSample({
        imageBase64: predItem.imageBase64,
        label: correctLabel || predItem.predicted,
        source: "Mistake Feedback",
        timestamp
      });
    }

    res.status(200).json({ status: "success", message: "Feedback archived into database" });
  } catch (error: any) {
    console.error("Feedback submission failure:", error);
    res.status(500).json({ error: "Failed storing feedback: " + error.message });
  }
}
