export interface Echo {
  id: string;
  content: string;
  createdAt: string;
}

export interface Entry {
  id: string;
  wordCount: number;
  charCount: number;
  keywordFlags: string[];
  sentimentScore: number | null;
  createdAt: string;
}

export interface Session {
  sessionId: string;
  expiresAt: string;
  entryCount: number;
}

export type PatternType =
  | 'keyword_frequency'
  | 'entry_length_drift'
  | 'entry_frequency'
  | 'sentiment_arc';

export interface Pattern {
  type: PatternType;
  observation: string;
  weight: number;
}

export interface SafetyResource {
  name: string;
  contact: string;
  message: string;
}

export interface SafetyScanResult {
  flagged: boolean;
  score: number;
  keywordFlags: string[];
  resource: SafetyResource | null;
}
