import { VercelRequest, VercelResponse } from "@vercel/node";
import { startRetraining } from "../../lib/retrainingState.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    const success = startRetraining();
    if (!success) {
      return res.status(400).json({ error: "Another retraining run is currently in progress." });
    }

    return res.status(200).json({ message: "Training loop scheduled online", status: "started" });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
