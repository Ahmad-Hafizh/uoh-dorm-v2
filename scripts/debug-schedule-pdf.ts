import fs from "node:fs";
import path from "node:path";
import { getDocumentProxy } from "unpdf";
import { formatMinuteTo24h } from "../lib/schedule/time";
import {
  MAX_PDF_PAGES,
  normalizePdfText,
  parseUohSchedulePdf,
} from "../lib/schedule/pdf-parser";

async function main() {
  const args = process.argv.slice(2);
  const dumpTokens = args.includes("--dump-tokens");
  const fileArg = args.find((a) => !a.startsWith("--"));

  if (!fileArg) {
    console.error('Usage: npx tsx scripts/debug-schedule-pdf.ts "<path.pdf>" [--dump-tokens]');
    process.exit(1);
  }

  const resolved = path.resolve(fileArg);
  if (!fs.existsSync(resolved)) {
    console.error(`File not found: ${resolved}`);
    process.exit(1);
  }

  const buffer = fs.readFileSync(resolved);
  const result = await parseUohSchedulePdf(buffer);

  console.log("=== PARSE RESULT ===");
  console.log("File:    ", resolved);
  console.log("Source:  ", result.source ?? "null");
  console.log("Metadata:", JSON.stringify(result.metadata, null, 2));
  console.log("Warnings:", JSON.stringify(result.warnings, null, 2));
  console.log(`Entries (${result.entries.length}):`);

  if (result.entries.length > 0) {
    console.table(
      result.entries.map((e) => ({
        dayOfWeek: e.dayOfWeek ?? "MISSING",
        time:
          e.startMinute != null && e.endMinute != null
            ? `${formatMinuteTo24h(e.startMinute)}–${formatMinuteTo24h(e.endMinute)}`
            : "MISSING",
        crn: e.crn ?? "",
        courseCode: e.courseCode ?? "",
        section: e.section ?? "",
        courseName: e.courseName.slice(0, 32),
        credits: e.creditHours ?? "",
        type: e.sessionType,
        building: e.building ?? "",
        room: e.room ?? "",
        instructor: (e.instructor ?? "").slice(0, 24),
        needsReview: e.needsReview ? e.reviewReasons.join(",") : "no",
      })),
    );
  }

  if (dumpTokens) {
    console.log("\n=== PAGE 1 TOKENS (MAX 150) ===");
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    try {
      const pagesToInspect = Math.min(pdf.numPages, MAX_PDF_PAGES);
      if (pagesToInspect >= 1) {
        const page = await pdf.getPage(1);
        const textContent = await page.getTextContent();
        let printed = 0;
        for (const rawItem of textContent.items) {
          if (printed >= 150) break;
          if (
            rawItem &&
            typeof rawItem === "object" &&
            "str" in rawItem &&
            typeof rawItem.str === "string" &&
            "transform" in rawItem &&
            Array.isArray(rawItem.transform) &&
            rawItem.transform.length >= 6
          ) {
            const x = Math.round(Number(rawItem.transform[4]) * 10) / 10;
            const y = Math.round(Number(rawItem.transform[5]) * 10) / 10;
            const width =
              "width" in rawItem && typeof rawItem.width === "number"
                ? Math.round(rawItem.width * 10) / 10
                : 0;
            const rawStr = rawItem.str;
            if (!rawStr.trim()) continue;
            const normalizedStr = normalizePdfText(rawStr);
            console.log(
              `[${String(printed + 1).padStart(3, "0")}] x=${x} y=${y} w=${width} raw=${JSON.stringify(rawStr)} norm=${JSON.stringify(normalizedStr)}`,
            );
            printed++;
          }
        }
      }
    } finally {
      await pdf.cleanup().catch(() => {});
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
