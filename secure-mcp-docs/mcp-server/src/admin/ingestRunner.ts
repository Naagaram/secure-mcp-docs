import { spawn } from "node:child_process";
import path from "node:path";

export type IngestJobStatus = {
  running: boolean;
  startedAt?: string;
  finishedAt?: string;
  exitCode?: number;
  output: string;
};

const status: IngestJobStatus = {
  running: false,
  output: "",
};

export function getIngestStatus(): IngestJobStatus {
  return { ...status };
}

export function runIngestAll(): Promise<IngestJobStatus> {
  if (status.running) {
    return Promise.resolve({ ...status });
  }

  const repoRoot = path.resolve(process.cwd(), "..");
  status.running = true;
  status.startedAt = new Date().toISOString();
  status.finishedAt = undefined;
  status.exitCode = undefined;
  status.output = "";

  return new Promise((resolve) => {
    const child = spawn("make", ["ingest-all"], {
      cwd: repoRoot,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    child.stdout.on("data", (buf) => {
      status.output += buf.toString("utf8");
    });

    child.stderr.on("data", (buf) => {
      status.output += buf.toString("utf8");
    });

    child.on("close", (code) => {
      status.running = false;
      status.finishedAt = new Date().toISOString();
      status.exitCode = code ?? 1;
      resolve({ ...status });
    });
  });
}
