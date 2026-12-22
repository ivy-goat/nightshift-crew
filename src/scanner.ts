import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { logMessage } from "./logger.ts";

export type ScanIssue = {
  filePath: string;
  issueType: "missing_docstring" | "formatting" | "untyped_any" | "markdown_header";
  description: string;
};

export class ScannerAgent {
  private workspaceDir: string;

  constructor(workspaceDir: string) {
    this.workspaceDir = workspaceDir;
  }

  public scan(): ScanIssue[] {
    logMessage("INFO", "Scanner", `Scanning workspace: ${this.workspaceDir}`);
    const issues: ScanIssue[] = [];
    const files = this.walk(this.workspaceDir);

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      if (file.endsWith(".ts")) {
        if (!content.includes("/**") && !content.includes("//")) {
          issues.push({
            filePath: file,
            issueType: "missing_docstring",
            description: "Missing docstrings or comments in TypeScript file"
          });
        }
        if (content.includes(": any")) {
          issues.push({
            filePath: file,
            issueType: "untyped_any",
            description: "Found explicit 'any' type violating strict rules"
          });
        }
      } else if (file.endsWith(".md")) {
        if (!content.startsWith("#")) {
          issues.push({
            filePath: file,
            issueType: "markdown_header",
            description: "Markdown file missing primary header"
          });
        }
      }
    }

    logMessage("INFO", "Scanner", `Scan complete. Found ${issues.length} potential issues across ${files.length} files.`);
    return issues;
  }

  private walk(dir: string): string[] {
    let results: string[] = [];
    if (!existsSync(dir)) return results;
    const list = readdirSync(dir);
    for (const file of list) {
      const filePath = join(dir, file);
      const stat = statSync(filePath);
      if (stat && stat.isDirectory()) {
        results = results.concat(this.walk(filePath));
      } else {
        results.push(filePath);
      }
    }
    return results;
  }
}
