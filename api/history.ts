import { VercelRequest, VercelResponse } from "@vercel/node";
import { getPredictions, clearHistory } from "../lib/db.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method === "GET") {
    try {
      const predictions = await getPredictions();
      // Format response exactly as frontend expects
      const formatted = predictions.slice(0, 50).map((r) => ({
        id: r.id,
        predicted: r.predicted,
        confidence: r.confidence,
        timestamp: r.timestamp,
        category: r.category,
        imageBase64: r.imageBase64,
        feedbackStatus: r.feedbackStatus,
        feedbackLabel: r.feedbackLabel,
        explainableAI: {
          attentionDescription: r.attentionDescription,
          heatmapZones: typeof r.heatmapData === "string" ? JSON.parse(r.heatmapData || "[]") : r.heatmapData
        }
      }));
      return res.status(200).json(formatted);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  } else if (req.method === "DELETE") {
    try {
      await clearHistory();
      return res.status(200).json({ status: "success", message: "History database cleared successfully" });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  } else {
    res.setHeader("Allow", ["GET", "DELETE"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }
}
