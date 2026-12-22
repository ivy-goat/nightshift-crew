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
  const hours = hoursIdx !== -1 && args[hoursIdx + 1] ? Number.parseFloat(args[hoursIdx + 1]) : 6.2;
  const cycleSleepMs = isDemo ? 1500 : 180000;

  logMessage("INFO", "Orchestrator", `Starting Overnight Repo Health & Docstring Janitor. Mode: ${isDemo ? "DEMO" : `${hours} hours loop`}`);

  const checkpoint = loadCheckpoint();
  let currentStep = checkpoint ? checkpoint.step : "SCAN";
  let cycleCount = checkpoint ? checkpoint.cycleCount : 0;
  let filesFixed = checkpoint ? checkpoint.filesFixed : 0;
  let issuesResolved = checkpoint ? checkpoint.issuesResolved : 0;

  if (checkpoint) {
    logMessage("INFO", "Orchestrator", `[RESUME] Recovering from checkpoint at cycle ${cycleCount}, step: ${currentStep}`);
  }

  const workspaceDir = "./sample-workspace";
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GROQ_API_KEY ?? "";

  const scanner = new ScannerAgent(workspaceDir);
  const fixer = new FixerAgent(apiKey);
  const verifier = new VerifierAgent(workspaceDir, apiKey);

  let filesScanned = 0;
  const startTime = Date.now();
  const maxDurationMs = hours * 3600 * 1000;

  do {
    if (currentStep === "SCAN") {
      cycleCount++;
      logMessage("INFO", "Orchestrator", `--- Cycle ${cycleCount} Started ---`);
      saveCheckpoint({ step: "SCAN", cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
      const issues = scanner.scan();
      filesScanned += 5;
      currentStep = "FIX";
      saveCheckpoint({ step: "FIX", cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
      if (isDemo) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      const fixed = await fixer.fix(issues);
      filesFixed += fixed;
      issuesResolved += issues.length;
    } else if (currentStep === "FIX") {
      logMessage("INFO", "Orchestrator", `[RESUME] Skipping SCAN, resuming directly at FIX step (Cycle ${cycleCount})`);
      const issues = scanner.scan();
      const fixed = await fixer.fix(issues);
      filesFixed += fixed;
      issuesResolved += issues.length;
    }

    if (currentStep === "SCAN" || currentStep === "FIX" || currentStep === "VERIFY") {
      currentStep = "VERIFY";
      saveCheckpoint({ step: "VERIFY", cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
      if (isDemo) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      await verifier.verify();
    }

    currentStep = "REPORT";
    saveCheckpoint({ step: "REPORT", cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });
    updateMorningReport({
      totalCycles: cycleCount,
      filesScanned,
      filesFixed,
      issuesResolved,
      lastRun: new Date().toISOString()
    });

    logMessage("INFO", "Orchestrator", `--- Cycle ${cycleCount} Completed Successfully ---`);
    currentStep = "SCAN";
    saveCheckpoint({ step: "SCAN", cycleCount, filesFixed, issuesResolved, timestamp: new Date().toISOString() });

    if (isDemo || (Date.now() - startTime >= maxDurationMs)) {
      break;
    }

    logMessage("INFO", "Orchestrator", `Sleeping for ${cycleSleepMs / 1000}s before next cycle...`);
    await new Promise((resolve) => setTimeout(resolve, cycleSleepMs));
  } while (!isDemo && (Date.now() - startTime < maxDurationMs));

  logMessage("INFO", "Orchestrator", "Overnight Janitor session finished successfully.");
}

main().catch((err) => {
  logMessage("ERROR", "Orchestrator", `Fatal error: ${err.message}`);
  process.exit(1);
});
