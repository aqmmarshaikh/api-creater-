import { TechnologyEvidence } from "./snapshot";

export type DiffChangeStatus = "ADDED" | "REMOVED" | "MODIFIED" | "UNCHANGED";

export interface DetectedPriceChange {
  itemOrContext?: string;
  oldPrice?: string;
  newPrice?: string;
  difference?: string;
}

export interface HeadingDiffItem {
  level: number;
  text: string;
  status: "ADDED" | "REMOVED" | "UNCHANGED";
}

export interface PageDiffItem {
  url: string;
  path: string;
  status: DiffChangeStatus;
  oldTitle?: string;
  newTitle?: string;
  titleChanged: boolean;
  contentHashOld?: string;
  contentHashNew?: string;
  wordCountOld?: number;
  wordCountNew?: number;
  wordDelta?: number;
  headingsDiff?: HeadingDiffItem[];
  priceChanges?: DetectedPriceChange[];
  sampleTextChanges?: {
    addedSnippets: string[];
    removedSnippets: string[];
  };
}

export interface TechStackDiff {
  added: TechnologyEvidence[];
  removed: TechnologyEvidence[];
  unchanged: TechnologyEvidence[];
}

export interface SeoDiff {
  titleChanged: boolean;
  oldTitle?: string;
  newTitle?: string;
  descriptionChanged: boolean;
  oldDescription?: string;
  newDescription?: string;
}

export interface DesignTokensDiff {
  colorsAdded: string[];
  colorsRemoved: string[];
  primaryColorChanged: boolean;
  oldPrimary?: string;
  newPrimary?: string;
  typographyChanged: boolean;
}

export interface DiffSummaryMetrics {
  totalOldPages: number;
  totalNewPages: number;
  pagesAdded: number;
  pagesRemoved: number;
  pagesModified: number;
  pagesUnchanged: number;
  volatilityScorePct: number; // 0% (identical) to 100% (completely different)
  totalWordDelta: number;
  priceChangesDetectedCount: number;
}

export interface SnapshotDiffReport {
  domain: string;
  oldSnapshotId: string;
  newSnapshotId: string;
  oldTimestamp: number;
  newTimestamp: number;
  timeDifferenceReadable: string;
  metrics: DiffSummaryMetrics;
  techDiff: TechStackDiff;
  seoDiff: SeoDiff;
  designDiff: DesignTokensDiff;
  pageDiffs: PageDiffItem[];
  executiveSummary: string;
  aiInsights?: string;
  generatedAt: number;
}
