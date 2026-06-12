import { VercelRequest, VercelResponse } from "@vercel/node";
import { getRetrainingState } from "../../lib/retrainingState.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    const state = getRetrainingState();
    return res.status(200).json(state);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
