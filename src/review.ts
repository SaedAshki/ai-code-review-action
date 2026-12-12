import { GitHubClient } from './github';
import { OpenAIClient } from './llm/openai';
import { AnthropicClient } from './llm/anthropic';
import {
  ReviewConfig,
  FileDiff,
  ParsedDiff,
  ReviewIssue,
  ReviewSummary,
  SeverityLevel,
  SEVERITY_ORDER,
  SEVERITY_EMOJI,
  CATEGORY_EMOJI,
} from './types';
import { parseDiff, getFileContentFromDiff, filterDiffsByPatterns, truncateDiff } from './diff';

export class CodeReviewer {
  private github: GitHubClient;
  private openai?: OpenAIClient;
  private anthropic?: AnthropicClient;
  private config: ReviewConfig;

  constructor(github: GitHubClient, config: ReviewConfig) {
    this.github = github;
    this.config = config;

    if (config.openaiApiKey) {
      this.openai = new OpenAIClient(config);
    }
    if (config.anthropicApiKey) {
      this.anthropic = new AnthropicClient(config);
    }

    if (!this.openai && !this.anthropic) {
      throw new Error('Either OpenAI or Anthropic API key is required');
    }
  }

  async reviewPullRequest(prNumber: number): Promise<ReviewSummary> {
    console.log(`🔍 Starting AI code review for PR #${prNumber}`);

    const pr = await this.github.getPullRequest(prNumber);
    console.log(`📋 PR: "${pr.title}" by @${pr.user.login} (${pr.changedFiles} files, +${pr.additions}/-${pr.deletions})`);

    const files = await this.github.getPullRequestFiles(prNumber);
    console.log(`📁 Fetched ${files.length} changed files`);

    const filteredFiles = filterDiffsByPatterns(
      files,
      this.config.includePatterns.split(',').map(s => s.trim()),
      this.config.excludePatterns.split(',').map(s => s.trim())
    );
    console.log(`✅ ${filteredFiles.length} files after filtering`);

    const filesToReview = filteredFiles.slice(0, this.config.maxFiles);
    if (filteredFiles.length > this.config.maxFiles) {
      console.log(`⚠️ Limiting to ${this.config.maxFiles} files (${filteredFiles.length} total)`);
    }

    const allIssues: ReviewIssue[] = [];
    let totalTokens = { prompt: 0, completion: 0, total: 0 };

    for (const file of filesToReview) {
      if (file.status === 'removed') continue;
      if (!file.patch) {
        console.log(`⏭️ Skipping ${file.filename} (no patch)`);
        continue;
      }

      console.log(`🔎 Reviewing ${file.filename} (+${file.additions}/-${file.deletions})`);

      const parsedDiff = parseDiff(file.patch);
      if (!parsedDiff || parsedDiff.length === 0) continue;

      for (const parsed of parsedDiff) {
        const truncated = truncateDiff(parsed, this.config.maxLinesPerFile);
        const { oldContent, newContent } = getFileContentFromDiff(truncated);

        if (!newContent.trim()) continue;

        try {
          const issues = await this.reviewFile(file.filename, oldContent, newContent);
          allIssues.push(...issues);
        } catch (error) {
          console.error(`❌ Error reviewing ${file.filename}:`, error);
        }
      }
    }

    const filteredIssues = GitHubClient.filterIssuesBySeverity(
      allIssues,
      this.config.severityThreshold
    );

    console.log(`📊 Found ${allIssues.length} total issues, ${filteredIssues.length} above threshold`);

    const summary = this.generateSummary(filteredIssues);

    await this.postReview(prNumber, pr.head.sha, filteredIssues, summary);

    return summary;
  }

  private async reviewFile(
    filePath: string,
    oldContent: string,
    newContent: string
  ): Promise<ReviewIssue[]> {
    const client = this.anthropic || this.openai!;
    const response = await client.reviewCode(
      filePath,
      oldContent,
      newContent,
      this.config.customInstructions
    );

    return response.issues.map((issue) => ({
      ...issue,
      file: filePath,
    }));
  }

  private generateSummary(issues: ReviewIssue[]): ReviewSummary {
    const summary: ReviewSummary = {
      totalIssues: issues.length,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 0,
      lowCount: 0,
      issuesByCategory: {
        security: 0,
        correctness: 0,
        performance: 0,
        maintainability: 0,
        types: 0,
        testing: 0,
        style: 0,
        documentation: 0,
      },
      issuesByFile: {},
    };

    for (const issue of issues) {
      switch (issue.severity) {
        case 'critical': summary.criticalCount++; break;
        case 'high': summary.highCount++; break;
        case 'medium': summary.mediumCount++; break;
        case 'low': summary.lowCount++; break;
      }
      summary.issuesByCategory[issue.category]++;
      summary.issuesByFile[issue.file] = (summary.issuesByFile[issue.file] || 0) + 1;
    }

    return summary;
  }

  private async postReview(
    prNumber: number,
    commitSha: string,
    issues: ReviewIssue[],
    summary: ReviewSummary
  ): Promise<void> {
    if (this.config.commentMode === 'summary') {
      await this.postSummaryReview(prNumber, commitSha, issues, summary);
    } else {
      await this.postInlineReview(prNumber, commitSha, issues, summary);
    }
  }

  private async postInlineReview(
    prNumber: number,
    commitSha: string,
    issues: ReviewIssue[],
    summary: ReviewSummary
  ): Promise<void> {
    const comments = GitHubClient.convertToReviewComments(
      issues,
      SEVERITY_EMOJI,
      CATEGORY_EMOJI
    );

    const body = this.formatSummaryBody(summary);

    await this.github.createReview(prNumber, commitSha, body, comments, 'COMMENT');
    console.log(`✅ Posted ${comments.length} inline comments`);
  }

  private async postSummaryReview(
    prNumber: number,
    commitSha: string,
    issues: ReviewIssue[],
    summary: ReviewSummary
  ): Promise<void> {
    const body = this.formatDetailedSummaryBody(issues, summary);
    await this.github.postSummaryComment(prNumber, body);
    console.log(`✅ Posted summary comment`);
  }

  private formatSummaryBody(summary: ReviewSummary): string {
    const lines = [
      `## ${this.config.reviewTitle}`,
      '',
      `**Summary**: ${summary.totalIssues} issues found `,
      `(${summary.criticalCount}🚨 ${summary.highCount}🔴 ${summary.mediumCount}⚠️ ${summary.lowCount}💡)`,
      '',
      '### By Category',
    ];

    for (const [category, count] of Object.entries(summary.issuesByCategory)) {
      if (count > 0) {
        lines.push(`- ${CATEGORY_EMOJI[category as keyof typeof CATEGORY_EMOJI]} ${category}: ${count}`);
      }
    }

    lines.push('', '### By File');
    for (const [file, count] of Object.entries(summary.issuesByFile).sort((a, b) => b[1] - a[1])) {
      lines.push(`- \`${file}\`: ${count} issues`);
    }

    lines.push('', '---', '*Reviewed by AI Code Review Action*');

    return lines.join('\n');
  }

  private formatDetailedSummaryBody(issues: ReviewIssue[], summary: ReviewSummary): string {
    const lines = [
      `## ${this.config.reviewTitle}`,
      '',
      `**Summary**: ${summary.totalIssues} issues found `,
      `(${summary.criticalCount}🚨 ${summary.highCount}🔴 ${summary.mediumCount}⚠️ ${summary.lowCount}💡)`,
      '',
    ];

    const bySeverity: Record<SeverityLevel, ReviewIssue[]> = {
      critical: [],
      high: [],
      medium: [],
      low: [],
    };

    for (const issue of issues) {
      bySeverity[issue.severity].push(issue);
    }

    for (const severity of ['critical', 'high', 'medium', 'low'] as SeverityLevel[]) {
      const sevIssues = bySeverity[severity];
      if (sevIssues.length === 0) continue;

      lines.push(`### ${SEVERITY_EMOJI[severity]} ${severity.toUpperCase()} (${sevIssues.length})`, '');

      for (const issue of sevIssues) {
        lines.push(
          `#### ${CATEGORY_EMOJI[issue.category]} \`${issue.file}:${issue.line}\``,
          '',
          `> ${issue.message}`,
          '',
          '\`\`\`',
          issue.code,
          '\`\`\`',
          ''
        );

        if (issue.suggestion) {
          lines.push('**Suggestion**:', '', '\`\`\`', issue.suggestion, '\`\`\`', '');
        }

        if (issue.reference) {
          lines.push(`**Reference**: ${issue.reference}`, '');
        }

        lines.push('---', '');
      }
    }

    lines.push('---', '*Reviewed by AI Code Review Action*');

    return lines.join('\n');
  }
}