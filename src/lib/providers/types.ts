export interface TestResult {
  ok: boolean;
  error?: string;
  note?: string;
}

export interface ScanSubmit {
  providerScanId: string;
  status: "pending" | "processing";
}

export interface ScanResult {
  providerScanId: string;
  status: "completed" | "failed";
  similarity?: number; // 0–100
  sources?: ScanSource[];
  summary?: string;
  reportUrl?: string;
  raw?: unknown;
  error?: string;
}

export interface ScanSource {
  url: string;
  title?: string;
  similarity?: number;
  /** Copyleaks reports matched word counts per source (not a per-source percentage). */
  matchedWords?: number;
  matchedSnippets?: string[];
}
