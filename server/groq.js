import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function extractProposal(emailText) {
  if (!emailText) {
    throw new Error("extractProposal called without email text");
  }

  const systemPrompt = `
You are an information extraction engine.
Return ONLY a valid JSON object. No explanations. No extra text. No sentences.

The JSON MUST strictly follow this shape:

{
  "vendorName": "",
  "contactEmail": "",
  "services": [],
  "pricing": {
    "currency": "",
    "amount": 0
  }
}

If a value is missing, use an empty string or empty array.
NO other fields. NO comments. NO preface text.
`;

  const completion = await client.chat.completions.create({
    model: process.env.GROQ_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: emailText }
    ],
    temperature: 0, // very important for predictable JSON
  });

  let raw = completion.choices[0].message.content.trim();
  console.log("🟢 Raw Groq Output:", raw);

  // Remove accidental noise like ```json or other intro text
  raw = raw.replace(/^[^{]*/, ""); // remove everything before first {
  raw = raw.replace(/```.*?```/gs, ""); // remove fenced blocks
  raw = raw.replace(/```/g, ""); // just in case

  try {
    const parsed = JSON.parse(raw);
    return parsed;
  } catch (err) {
    console.error("❌ JSON Parse Failed. Raw output:", raw);
    throw new Error("Groq did not return valid JSON");
  }
}


export async function groq(prompt) {
  const completion = await client.chat.completions.create({
    model: process.env.GROQ_MODEL,
    messages: [
      { role: "system", content: "You are an expert procurement evaluator." },
      { role: "user", content: prompt }
    ]
  });

  let output = completion.choices[0].message.content.trim();
  output = output.replace(/```json|```/g, "").trim(); // cleanup
  return output;
}