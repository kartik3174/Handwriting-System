import { VercelRequest, VercelResponse } from "@vercel/node";
import { getSamples, saveSample, deleteSample } from "../../lib/db.ts";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method === "GET") {
    try {
      const samples = await getSamples();
      return res.status(200).json(samples.slice(0, 100));
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  } else if (req.method === "POST") {
    try {
      const { imageBase64, label, source } = req.body;
      if (!imageBase64 || !label) {
        return res.status(400).json({ error: "Missing image or label" });
      }
      const timestamp = new Date().toISOString();
      await saveSample({
        imageBase64,
        label,
        source: source || "Admin Upload",
        timestamp
      });
      return res.status(200).json({ status: "success", message: "Sample added successfully to training vault" });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  } else if (req.method === "DELETE") {
    try {
      const id = req.query.id;
      if (!id) {
        return res.status(400).json({ error: "Missing sample ID" });
      }
      const idNum = Number(id);
      const deleted = await deleteSample(idNum);
      if (!deleted) {
        return res.status(404).json({ error: "Sample not found" });
      }
      return res.status(200).json({ status: "success" });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  } else {
    res.setHeader("Allow", ["GET", "POST", "DELETE"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }
}
