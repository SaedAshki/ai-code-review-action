import { getInput, setFailed, setOutput, info, warning } from '@actions/core';
import { context } from '@actions/github';
import { GitHubClient } from './github';
import { CodeReviewer } from './review';
import { ReviewConfig, SeverityLevel } from './types';

function parseInput(): ReviewConfig {
  const githubToken = getInput('github-token', { required: true });
  const openaiApiKey = getInput('openai-api-key') || undefined;
  const anthropicApiKey = getInput('anthropic-api-key') || undefined;
  const model = getInput('model') || 'gpt-4o-mini';
  const maxTokens = parseInt(getInput('max-tokens') || '4000', 10);
  const temperature = parseFloat(getInput('temperature') || '0.1');
  const severityThreshold = getInput('severity-threshold') as SeverityLevel;
  const excludePatterns = getInput('exclude-patterns');
  const includePatterns = getInput('include-patterns');
  const customInstructions = getInput('custom-instructions') || undefined;
  const reviewTitle = getInput('review-title') || '🤖 AI Code Review';
  const commentMode = getInput('comment-mode') as 'inline' | 'summary';
  const maxFiles = parseInt(getInput('max-files') || '20', 10);
  const maxLinesPerFile = parseInt(getInput('max-lines-per-file') || '500', 10);
  const failOnCritical = getInput('fail-on-critical') === 'true';

  const validSeverities: SeverityLevel[] = ['low', 'medium', 'high', 'critical'];
  if (!validSeverities.includes(severityThreshold)) {
    throw new Error(`Invalid severity-threshold: ${severityThreshold}. Must be one of: ${validSeverities.join(', ')}`);
  }

  if (!openaiApiKey && !anthropicApiKey) {
    throw new Error('Either openai-api-key or anthropic-api-key is required');
  }

  return {
    githubToken,
    openaiApiKey,
    anthropicApiKey,
    model,
    maxTokens,
    temperature,
    severityThreshold,
    excludePatterns: excludePatterns.split(',').map(s => s.trim()),
    includePatterns: includePatterns.split(',').map(s => s.trim()),
    customInstructions,
    reviewTitle,
    commentMode,
    maxFiles,
    maxLinesPerFile,
    failOnCritical,
  };
}

async function run(): Promise<void> {
  try {
    info('🚀 Starting AI Code Review Action');

    const config = parseInput();
    info(`📝 Config: model=${config.model}, threshold=${config.severityThreshold}, mode=${config.commentMode}`);

    const prNumber = context.payload.pull_request?.number;
    if (!prNumber) {
      throw new Error('This action only runs on pull_request events');
    }

    const repository = context.repo.repo;
    const owner = context.repo.owner;

    const github = new GitHubClient(config.githubToken, `${owner}/${repository}`);
    const reviewer = new CodeReviewer(github, config);

    const summary = await reviewer.reviewPullRequest(prNumber);

    info(`✅ Review complete: ${summary.totalIssues} issues (${summary.criticalCount}🚨 ${summary.highCount}🔴 ${summary.mediumCount}⚠️ ${summary.lowCount}💡)`);

    setOutput('review-summary', JSON.stringify(summary));
    setOutput('critical-count', summary.criticalCount.toString());
    setOutput('high-count', summary.highCount.toString());
    setOutput('medium-count', summary.mediumCount.toString());
    setOutput('low-count', summary.lowCount.toString());

    if (config.failOnCritical && summary.criticalCount > 0) {
      setFailed(`❌ ${summary.criticalCount} critical issue(s) found. Failing workflow as configured.`);
    }

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    error(message);
    setFailed(`💥 AI Code Review failed: ${message}`);
  }
}

run();