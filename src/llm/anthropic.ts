import Anthropic from '@anthropic-ai/sdk';
import { ReviewConfig, LLMResponse } from '../types';

export class AnthropicClient {
  private client: Anthropic;
  private model: string;
  private maxTokens: number;
  private temperature: number;

  constructor(config: ReviewConfig) {
    this.client = new Anthropic({ apiKey: config.anthropicApiKey });
    this.model = config.model;
    this.maxTokens = config.maxTokens;
    this.temperature = config.temperature;
  }

  async reviewCode(
    filePath: string,
    oldContent: string,
    newContent: string,
    customInstructions?: string
  ): Promise<LLMResponse> {
    const prompt = this.buildPrompt(filePath, oldContent, newContent, customInstructions);

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: this.maxTokens,
      temperature: this.temperature,
      system: this.getSystemPrompt(),
      messages: [{ role: 'user', content: prompt }],
    });

    return this.parseResponse(response);
  }

  private getSystemPrompt(): string {
    return `You are an expert code reviewer. Analyze the provided code changes and identify issues.
Return a JSON object with this exact structure:
{
  "issues": [
    {
      "severity": "low|medium|high|critical",
      "category": "security|correctness|performance|maintainability|types|testing|style|documentation",
      "file": "string",
      "line": number,
      "endLine": number (optional),
      "code": "string (the problematic code snippet)",
      "message": "string (clear description of the issue)",
      "suggestion": "string (optional, suggested fix)",
      "reference": "string (optional, link to docs/OWASP/etc)"
    }
  ],
  "summary": "string (brief overall summary)"
}

Guidelines:
- Be precise: reference exact line numbers and code snippets
- Prioritize: security > correctness > performance > maintainability > types > testing > style > documentation
- Severity: critical (security vuln, data loss), high (bug, major perf), medium (maintainability, types), low (style, docs)
- Only report real issues, not preferences
- Include actionable suggestions with code examples`;
  }

  private buildPrompt(
    filePath: string,
    oldContent: string,
    newContent: string,
    customInstructions?: string
  ): string {
    const hasChanges = oldContent !== newContent;
    const diff = hasChanges ? this.generateDiff(oldContent, newContent) : newContent;

    return `Review the following code changes in \`${filePath}\`:

\`\`\`diff
${diff}
\`\`\`

${customInstructions ? `Additional instructions:\n${customInstructions}\n` : ''}

Focus on:
1. Security vulnerabilities (injection, auth bypass, secrets, crypto)
2. Correctness bugs (logic errors, edge cases, null handling)
3. Performance issues (N+1 queries, inefficient algorithms, memory leaks)
4. Maintainability (coupling, duplication, naming, architecture)
5. Type safety (strict TS, generics, inference, no 'any')
6. Testing gaps (missing tests, flaky tests, coverage)
7. Code style and documentation

Return JSON only.`;
  }

  private generateDiff(oldContent: string, newContent: string): string {
    const oldLines = oldContent.split('\n');
    const newLines = newContent.split('\n');
    const maxLines = 200;
    const diff: string[] = [];

    let i = 0, j = 0;
    while (i < oldLines.length || j < newLines.length) {
      if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
        if (diff.length < maxLines) diff.push(`  ${oldLines[i]}`);
        i++; j++;
      } else if (j < newLines.length && (i >= oldLines.length || oldLines[i] !== newLines[j])) {
        if (diff.length < maxLines) diff.push(`+ ${newLines[j]}`);
        j++;
      } else if (i < oldLines.length) {
        if (diff.length < maxLines) diff.push(`- ${oldLines[i]}`);
        i++;
      }
      if (diff.length >= maxLines) {
        diff.push('  ... (truncated)');
        break;
      }
    }

    return diff.join('\n');
  }

  private parseResponse(response: Anthropic.Messages.Message): LLMResponse {
    const content = response.content[0];
    if (content.type !== 'text') {
      return { issues: [], summary: 'Unexpected response format', tokensUsed: { prompt: 0, completion: 0, total: 0 } };
    }

    try {
      const parsed = JSON.parse(content.text);
      return {
        issues: parsed.issues || [],
        summary: parsed.summary || 'No summary provided',
        tokensUsed: {
          prompt: response.usage?.input_tokens || 0,
          completion: response.usage?.output_tokens || 0,
          total: (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0),
        },
      };
    } catch (e) {
      console.error('Failed to parse Anthropic response:', content.text);
      return {
        issues: [],
        summary: 'Failed to parse review response',
        tokensUsed: { prompt: 0, completion: 0, total: 0 },
      };
    }
  }
}