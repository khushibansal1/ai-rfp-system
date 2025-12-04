import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();
import { startEmailListener } from "./emailListener.js";
import { compareProposals } from "./compareProposals.js";

// Create Express app
const app = express();
app.use(cors());
app.use(express.json());
startEmailListener();

// ---- Ensure data folder exists ----
const dataFolder = path.join(process.cwd(), "data");
if (!fs.existsSync(dataFolder)) {
  fs.mkdirSync(dataFolder);
}

// ---- Ensure vendors.json exists ----
const vendorFile = path.join(dataFolder, "vendors.json");
if (!fs.existsSync(vendorFile)) {
  fs.writeFileSync(vendorFile, JSON.stringify([], null, 2));
}
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER, // your Gmail
    pass: process.env.EMAIL_PASS, // your App Password
  },
});
function extractJSON(str) {
  const start = str.indexOf("{");
  const end = str.lastIndexOf("}");

  if (start === -1 || end === -1) {
    throw new Error("LLM did not return valid JSON");
  }

  return str.substring(start, end + 1);
}
// ----------------------------------------------------------------------
// 🚀 API ROUTES
// ----------------------------------------------------------------------

// ✅ GET all vendors
app.get("/api/vendors", (req, res) => {
  try {
    const vendors = JSON.parse(fs.readFileSync(vendorFile, "utf8"));
    res.json(vendors);
  } catch (err) {
    res.status(500).json({ error: "Failed to read vendor file" });
  }
});
app.get("/compare", async (req, res) => {
  const subject = req.query.subject; // ?subject=RFP Reply
  const result = await compareProposals(subject);
  res.json(result);
});

// ✅ ADD a vendor
app.post("/api/vendors", (req, res) => {
  try {
    const vendors = JSON.parse(fs.readFileSync(vendorFile, "utf8"));

    const newVendor = {
      id: Date.now(),
      ...req.body,
    };

    vendors.push(newVendor);

    fs.writeFileSync(vendorFile, JSON.stringify(vendors, null, 2));

    res.json(newVendor);
  } catch (err) {
    res.status(500).json({ error: "Failed to save vendor" });
  }
});

// ----------------------------------------------------------------------
// AI Convert Endpoint (placeholder)
// ----------------------------------------------------------------------

app.post("/api/convert", async (req, res) => {
  const { text } = req.body;

  if (!text) {
    return res.status(400).json({ error: "Missing text in request body" });
  }

  const prompt = `
Return ONLY valid JSON. No explanation, no English, no markdown.

Extract RFP details from:

"${text}"

JSON structure:
{
  "items": [],
  "budget": "",
  "delivery_time": "",
  "payment_terms": "",
  "warranty": ""
}
  `;

  try {
    const groqResponse = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "llama-3.1-8b-instant",
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
      }
    );

    let raw = groqResponse.data.choices[0].message.content.trim();

    // Extract JSON safely
    raw = extractJSON(raw);

    const json = JSON.parse(raw);

    res.json(json);
  } catch (err) {
    console.error("SERVER ERROR:", err.response?.data || err.message);
    res.status(500).json({
      error: err.response?.data || err.message,
    });
  }
});

app.post("/api/send-rfp", (req, res) => {
  const { vendorIds, rfpData } = req.body;

  const vendors = JSON.parse(fs.readFileSync(vendorFile, "utf8"));

  const selected = vendors.filter((v) => vendorIds.includes(v.id));

  selected.forEach((vendor) => {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: vendor.email,
      subject: "New RFP Request",
      text: `Hello ${vendor.name},
     
        You have received a new RFP:
        
        ${JSON.stringify(rfpData, null, 2)}
        
        Please reply with your quote.
        
        Thanks!`,
    };

    transporter.sendMail(mailOptions, (err, info) => {
      if (err) console.error("Email error:", err);
      else console.log(`Email sent to ${vendor.email}`);
    });
  });

  res.json({ message: "RFP sent to selected vendors!" });
});
// ----------------------------------------------------------------------
// START SERVER
// ----------------------------------------------------------------------

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
