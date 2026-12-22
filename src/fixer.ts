import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runAgent, tool } from "../../omega/packages/core/dist/index.js";
import { logMessage } from "./logger.ts";
import type { ScanIssue } from "./scanner.ts";

export class FixerAgent {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  public async fix(issues: ScanIssue[]): Promise<number> {
    logMessage("INFO", "Fixer", `Starting fix phase for ${issues.length} issues via Omega core & LLM/Fallback.`);
    let fixedCount = 0;

    for (const issue of issues) {
      try {
        const success = await this.applyFixWithOmegaAgent(issue);
        if (success) {
          fixedCount++;
          logMessage("INFO", "Fixer", `Successfully resolved issue in ${issue.filePath} (${issue.issueType})`);
        }
      } catch (err: any) {
        logMessage("WARN", "Fixer", `LLM agent error (${err.message}). Using deterministic fallback analyzer.`);
        const fallbackSuccess = this.applyDeterministicFallback(issue);
        if (fallbackSuccess) {
          fixedCount++;
          logMessage("INFO", "Fixer", `Successfully resolved issue via deterministic fallback in ${issue.filePath}`);
        }
      }
    }

    return fixedCount;
  }

  private async applyFixWithOmegaAgent(issue: ScanIssue): Promise<boolean> {
    const content = readFileSync(issue.filePath, "utf8");
    const model = process.env.GEMINI_API_KEY ? "google:gemini-3.5-flash-lite" : "groq:openai/gpt-oss-120b";

    if (!this.apiKey) {
      return this.applyDeterministicFallback(issue);
    }

    // Define a tool to write fixed content back safely
    const writeFixedFile = tool({
      name: "write_fixed_file",
      description: "Write the corrected file content to disk.",
      inputSchema: { filePath: "string", fixedContent: "string" },
      execute: ({ filePath, fixedContent }: { filePath: string; fixedContent: string }) => {
        writeFileSync(filePath, fixedContent, "utf8");
        return { success: true, filePath };
      }
    });

    const result = await runAgent(
      {
        name: "Janitor Fixer Agent",
        instructions: "Analyze the file issue and call write_fixed_file with the corrected code including docstrings and strict types.",
        model,
        tools: [writeFixedFile]
      },
      `File: ${issue.filePath}\nIssue Type: ${issue.issueType}\nDescription: ${issue.description}\nContent:\n${content}`
    );

    // Check if tool was invoked or apply fallback if agent didn't invoke tool directly
    const toolCalled = result.toolResults.some((tr: { ok: boolean }) => tr.ok);
    if (!toolCalled) {
      return this.applyDeterministicFallback(issue);
    }

    return true;
  }

  private applyDeterministicFallback(issue: ScanIssue): boolean {
    const content = readFileSync(issue.filePath, "utf8");
    let updated = content;

    if (issue.issueType === "missing_docstring") {
      const headerDoc = `/**\n * @module ${issue.filePath.replace(/\\/g, "/")}\n * Automated docstring injection by Nightshift Crew Janitor.\n */\n\n`;
      if (!content.includes("@module")) {
        updated = headerDoc + content;
        writeFileSync(issue.filePath, updated, "utf8");
        return true;
      }
    } else if (issue.issueType === "untyped_any") {
      updated = content.replace(/:\s*any/g, ": unknown");
      writeFileSync(issue.filePath, updated, "utf8");
      return true;
    } else if (issue.issueType === "markdown_header") {
      updated = `# Janitor Report\n\n` + content;
      writeFileSync(issue.filePath, updated, "utf8");
      return true;
    }

    return false;
  }
}
