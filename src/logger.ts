import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const LOGS_DIR = "logs";
const LOG_FILE = join(LOGS_DIR, "nightshift.log");

export function logMessage(level: "INFO" | "WARN" | "ERROR", agent: string, message: string): void {
  if (!existsSync(LOGS_DIR)) {
    mkdirSync(LOGS_DIR, { recursive: true });
  }
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] [${level}] [${agent}] ${message}\n`;
  appendFileSync(LOG_FILE, entry, "utf8");
  console.log(entry.trim());
}
