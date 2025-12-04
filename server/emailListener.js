// emailListener.js
import Imap from "imap";
import { simpleParser } from "mailparser";
import fs from "fs";
import { extractProposal } from "./groq.js";

export function startEmailListener() {
  const imap = new Imap({
    user: process.env.EMAIL_USER,
    password: process.env.EMAIL_PASS,
    host: "imap.gmail.com",
    port: 993,
    tls: true,
    tlsOptions: { rejectUnauthorized: false } // fixes cert issue
  });

  imap.once("ready", () => {
    imap.openBox("INBOX", false, () => {
      console.log("📩 Email listener active…");

      // Trigger on new emails
      imap.on("mail", () => {
        // Search only for UNSEEN emails with "RFP" in subject
        imap.search(["UNSEEN", ["HEADER", "SUBJECT", "RFP"]], (err, results) => {
          if (err) {
            console.error("❌ Search error:", err);
            return;
          }

          if (!results || results.length === 0) {
            console.log("📭 No new RFP emails.");
            return;
          }

          // Sort by UID descending to get the latest email first
          results.sort((a, b) => b - a);
          const latestUID = results[0]; // Only process the latest email

          const f = imap.fetch(latestUID, { bodies: "" });

          f.on("message", (msg) => {
            msg.on("body", async (stream) => {
              try {
                const parsed = await simpleParser(stream);

                console.log("📧 New RFP response from:", parsed.from.text);
                console.log("📌 Subject:", parsed.subject);

                const emailBody = parsed.text?.trim() || parsed.html?.trim() || "";

                if (!emailBody) {
                  console.log("⚠️ No email body found, skipping");
                  return;
                }

                // Extract using Groq AI
                const extracted = await extractProposal(emailBody);

                const path = "./data/proposals.json";
let existing = [];

if (fs.existsSync(path)) {
  try {
    const fileContent = fs.readFileSync(path, "utf8").trim();
    if (fileContent) {
      existing = JSON.parse(fileContent);
    }
  } catch (err) {
    console.warn("⚠️ Could not parse existing proposals.json, starting fresh.");
    existing = [];
  }
}

existing.push({
  id: Date.now(),
  vendor_email: parsed.from.text,
  subject: parsed.subject,
  raw_message: emailBody,
  extracted,
  received_at: new Date().toISOString()
});

fs.writeFileSync(path, JSON.stringify(existing, null, 2));


                console.log("✅ Proposal saved successfully\n");
              } catch (parseErr) {
                console.error("❌ Error parsing email:", parseErr);
              }
            });
          });

          f.once("error", (fetchErr) => {
            console.error("❌ Fetch error:", fetchErr);
          });
        });
      });
    });
  });

  imap.once("error", (err) => {
    console.error("❌ IMAP Error:", err.message);
  });

  imap.once("end", () => {
    console.log("❌ IMAP connection ended");
  });

  imap.connect();
}
