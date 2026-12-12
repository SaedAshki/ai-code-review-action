export interface ReviewConfig {
  githubToken: string;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  model: string;
  maxTokens: number;
  temperature: number;
  severityThreshold: SeverityLevel;
  excludePatterns: string[];
  includePatterns: string[];
  customInstructions?: string;
  reviewTitle: string;
  commentMode: 'inline' | 'summary';
  maxFiles: number;
  maxLinesPerFile: number;
  failOnCritical: boolean;
}

export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';

export interface ReviewIssue {
  severity: SeverityLevel;
  category: IssueCategory;
  file: string;
  line: number;
  endLine?: number;
  code: string;
  message: string;
  suggestion?: string;
  reference?: string;
}

export type IssueCategory =
  | 'security'
  | 'correctness'
  | 'performance'
  | 'maintainability'
  | 'types'
  | 'testing'
  | 'style'
  | 'documentation';

export interface FileDiff {
  filename: string;
  status: 'added' | 'modified' | 'removed' | 'renamed';
  additions: number;
  deletions: number;
  patch?: string;
  previousFilename?: string;
}

export interface PullRequestInfo {
  number: number;
  title: string;
  body: string;
  base: { sha: string; ref: string; repo: { full_name: string } };
  head: { sha: string; ref: string; repo: { full_name: string } };
  user: { login: string };
  changedFiles: number;
  additions: number;
  deletions: number;
}

export interface ReviewComment {
  path: string;
  line: number;
  side: 'RIGHT' | 'LEFT';
  body: string;
  startLine?: number;
  startSide?: 'RIGHT' | 'LEFT';
}

export interface ReviewSummary {
  totalIssues: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  issuesByCategory: Record<IssueCategory, number>;
  issuesByFile: Record<string, number>;
}

export interface LLMResponse {
  issues: ReviewIssue[];
  summary: string;
  tokensUsed: {
    prompt: number;
    completion: number;
    total: number;
  };
}

export interface GitHubReviewRequest {
  event: 'COMMENT' | 'APPROVE' | 'REQUEST_CHANGES';
  body: string;
  comments: ReviewComment[];
}

export const SEVERITY_ORDER: Record<SeverityLevel, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export const SEVERITY_EMOJI: Record<SeverityLevel, string> = {
  low: '💡',
  medium: '⚠️',
  high: '🔴',
  critical: '🚨',
};

export const CATEGORY_EMOJI: Record<IssueCategory, string> = {
  security: '🔒',
  correctness: '🐛',
  performance: '⚡',
  maintainability: '🧹',
  types: '📝',
  testing: '🧪',
  style: '🎨',
  documentation: '📚',
};