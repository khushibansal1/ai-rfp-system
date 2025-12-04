import fs from "fs";
import { evaluateVendors } from "./groqEvaluation.js"; // We build this next

export function compareProposals(subject) {
  const path = "./data/proposals.json";

  if (!fs.existsSync(path)) {
    return { error: "No proposals found" };
  }

  const proposals = JSON.parse(fs.readFileSync(path, "utf8"));

  // Filter proposals for a specific RFP by subject
  const relevant = proposals.filter(p => p.subject.toLowerCase().includes(subject.toLowerCase()));

  if (relevant.length < 2) {
    return { error: "Not enough proposals to compare" };
  }

  return evaluateVendors(relevant);
}
