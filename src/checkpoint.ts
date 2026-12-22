import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const STATE_DIR = "state";
const CHECKPOINT_FILE = join(STATE_DIR, "checkpoint.json");

export interface CheckpointData {
  step: string;
  cycleCount: number;
  filesFixed: number;
  issuesResolved: number;
  timestamp: string;
}

export function loadCheckpoint(): CheckpointData | null {
  if (!existsSync(CHECKPOINT_FILE)) return null;
  try {
    const data = JSON.parse(readFileSync(CHECKPOINT_FILE, "utf8"));
    console.log(`[RESUME] Recovering from checkpoint at step: ${data.step}`);
    return data;
  } catch (err) {
    return null;
  }
}

export function saveCheckpoint(data: CheckpointData): void {
  if (!existsSync(STATE_DIR)) {
    mkdirSync(STATE_DIR, { recursive: true });
  }
  writeFileSync(CHECKPOINT_FILE, JSON.stringify(data, null, 2), "utf8");
}
