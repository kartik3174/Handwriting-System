import { VercelRequest, VercelResponse } from "@vercel/node";
import { getModelVersions, activateModelVersion } from "../../lib/db.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method === "GET") {
    try {
      const versions = await getModelVersions();
      return res.status(200).json(versions);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  } else if (req.method === "POST") {
    try {
      const id = req.query.id;
      if (!id) {
        return res.status(400).json({ error: "Missing model version ID" });
      }
      const idNum = Number(id);
      
      const versions = await getModelVersions();
      const targetVer = versions.find(mv => mv.id === idNum);
      if (!targetVer) {
        return res.status(404).json({ error: "Version not discovered" });
      }

      await activateModelVersion(idNum);
      return res.status(200).json({
        status: "success",
        message: `Activated classification model weights validation for '${targetVer.name}' (${targetVer.version})`
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  } else {
    res.setHeader("Allow", ["GET", "POST"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }
}
