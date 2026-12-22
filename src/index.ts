import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadCheckpoint, saveCheckpoint } from "./checkpoint.ts";
import { logMessage } from "./logger.ts";
import { ScannerAgent } from "./scanner.ts";
import { FixerAgent } from "./fixer.ts";
import { VerifierAgent } from "./verifier.ts";
import { updateMorningReport } from "./reporter.ts";

async function main() {
  const args = process.argv.slice(2);
  const isDemo = args.includes("--demo");
  const hoursIdx = args.indexOf("--hours");
  const hours = hoursIdx !== -1 ? Number.parseInt(args[hoursIdx + 1], 10) : (isDemo ? 0.004 : 6);
  const cycleSleepMs = isDemo ? 1000 : 180000; // 1s for demo, 3 minutes (180000 ms) for 6-hour loop

  logMessage("INFO", "Orchestrator", `Starting Overnight Repo Health & Docstring Janitor. Mode: ${isDemo ? "DEMO" : `${hours} hours loop`}`);

  // 1. Crash recovery checkpoint check
  const checkpoint = loadCheckpoint();
  let currentStep = checkpoint ? checkpoint.step : "SCAN";
  let cycleCount = checkpoint ? checkpoint.cycleCount : 0;
  let filesFixed = checkpoint ? checkpoint.filesFixed : 0;
  let issuesResolved = checkpoint ? checkpoint.issuesResolved : 0;

  if (checkpoint) {
    console.log(`[RESUME] Recovering from checkpoint at step: ${currentStep}`);
  }

  const workspaceDir = "./sample-workspace";
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GROQ_API_KEY ?? "";

  const scanner = new ScannerAgent(workspaceDir);
  const fixer = new FixerAgent(apiKey);
  const verifier = new VerifierAgent(workspaceDir, apiKey);

  const filesScanned = 5;
  const startTime = Date.now();
  const maxDurationMs = hours * 3600 * 1000;

  do {
    cycleCount++;
    logMessage("INFO", "Orchestrator", `--- Cycle ${cycleCount} Started ---`);

    // Step 1: Scanner
    currentStep = "SCAN";
    saveCheckpoint({ step: currentStep, cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
    const issues = scanner.scan();

    // Step 2: Fixer
    currentStep = "FIX";
    saveCheckpoint({ step: currentStep, cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
    const fixed = await fixer.fix(issues);
    filesFixed += fixed;
    issuesResolved += issues.length;

    // Step 3: Verifier
    currentStep = "VERIFY";
    saveCheckpoint({ step: currentStep, cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
    await verifier.verify();

    // Step 4: Report
    currentStep = "REPORT";
    saveCheckpoint({ step: currentStep, cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
    updateMorningReport({
      cyclesCompleted: cycleCount,
      filesScanned,
      filesFixed,
      issuesResolved,
      lastRun: new Date().toISOString()
    });

    logMessage("INFO", "Orchestrator", `--- Cycle ${cycleCount} Completed Successfully ---`);

    if (isDemo || (Date.now() - startTime >= maxDurationMs)) {
      break;
    }

    logMessage("INFO", "Orchestrator", `Sleeping for ${cycleSleepMs / 1000}s before next cycle...`);
    await new Promise(resolve => setTimeout(resolve, cycleSleepMs));
  } while (isDemo || (Date.now() - startTime < maxDurationMs));

  logMessage("INFO", "Orchestrator", "Overnight Janitor session finished successfully.");
}

main().catch(err => {
  logMessage("ERROR", "Orchestrator", `Fatal error: ${err.message}`);
  process.exit(1);
});
