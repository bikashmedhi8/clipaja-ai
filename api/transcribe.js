
import Busboy from "busboy";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GROQ_API_KEY belum dipasang di server",
      });
    }

    const chunks = [];
    let fileName = "audio.webm";
    let mimeType = "audio/webm";

    await new Promise((resolve, reject) => {
      const busboy = Busboy({ headers: req.headers });

      busboy.on("file", (fieldName, file, info) => {
        if (fieldName !== "file") {
          file.resume();
          return;
        }

        fileName = info.filename || fileName;
        mimeType = info.mimeType || mimeType;

        file.on("data", (data) => chunks.push(data));
      });

      busboy.on("error", reject);
      busboy.on("finish", resolve);
      req.pipe(busboy);
    });

    if (chunks.length === 0) {
      return res.status(400).json({
        error: "File audio tidak ditemukan",
      });
    }

    const audioBlob = new Blob(chunks, { type: mimeType });
    const formData = new FormData();

    formData.append("file", audioBlob, fileName);
    formData.append("model", "whisper-large-v3-turbo");
    formData.append("language", "id");
    formData.append("response_format", "verbose_json");
    formData.append("timestamp_granularities[]", "segment");

    const response = await fetch(
      "https://api.groq.com/openai/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: formData,
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: result.error?.message || "Transkripsi gagal",
      });
    }

    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({
      error: error.message || "Terjadi kesalahan server",
    });
  }
}
