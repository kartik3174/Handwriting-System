import { VercelRequest, VercelResponse } from "@vercel/node";
import { getPredictions } from "../lib/db.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    const predictions = await getPredictions();
    let csvStr = "ID,Prediction,Confidence,Category,Timestamp,Manual Feedback Status,Correction Entry\n";
    predictions.forEach((r) => {
      csvStr += `${r.id},"${r.predicted}",${r.confidence},"${r.category}","${r.timestamp}","${r.feedbackStatus}","${r.feedbackLabel || ""}"\n`;
    });

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=handwriting_predictions_report.csv");
    return res.status(200).send(csvStr);
  } catch (error: any) {
    return res.status(500).send(error.message);
  }
}
