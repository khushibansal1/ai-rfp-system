import Groq from "groq-sdk";
import dotenv from "dotenv";
dotenv.config();

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function evaluateVendors(vendorDataArray) {
  if (!Array.isArray(vendorDataArray)) {
    throw new Error("evaluateVendors called without array");
  }

  const systemPrompt = `
You are a vendor evaluation engine.
Return ONLY a valid JSON. No commentary. No explanation. No text before or after the JSON.

Output format:
{
  "bestVendor": "",
  "reason": "",
  "scoreCard": [
    {
      "vendor": "",
      "score": 0,
      "strengths": [],
      "weaknesses": []
    }
  ]
}

Rules:
- "score" must be a number 1–100
- If information missing, score neutrally (50)
- DO NOT include extra fields
- DO NOT write sentences outside JSON
`;

  const completion = await client.chat.completions.create({
    model: process.env.GROQ_MODEL,
    temperature: 0,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: JSON.stringify(vendorDataArray) }
    ],
  });

  let raw = completion.choices[0].message.content.trim();
  console.log("🟢 Raw Evaluation Output:", raw);

  // 🧹 Clean garbage BEFORE first bracket {
  raw = raw.replace(/^[^{]*/, "");

  // 🧹 Remove accidental code fences if any
  raw = raw.replace(/```json|```/g, "").trim();

  try {
    return JSON.parse(raw);
  } catch (e) {
    console.error("❌ JSON Parse failed for evaluation. Raw:");
    console.log(raw);
    throw new Error("Evaluation: Groq did not return valid JSON");
  }
}
