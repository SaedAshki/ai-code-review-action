# AI Code Review GitHub Action

A production-ready GitHub Action that uses LLMs (OpenAI/Anthropic) to automatically review pull requests for bugs, security issues, performance problems, and code quality.

## Features

- 🤖 **Multi-LLM Support**: OpenAI (GPT-4, GPT-3.5) or Anthropic (Claude 3 Opus/Sonnet/Haiku)
- 🔍 **Comprehensive Reviews**: Bugs, security, performance, maintainability, style
- 📝 **Inline Comments**: Posts review comments directly on changed lines
- ⚙️ **Highly Configurable**: Custom prompts, severity thresholds, file filters
- 💰 **Cost Control**: Token limits, model selection, caching
- 🔒 **Secure**: API keys via GitHub Secrets, no code sent to external services except LLM

---

## Quick Start

### 1. Add to Your Repository

Create `.github/workflows/ai-code-review.yml`:

```yaml
name: AI Code Review

on:
  pull_request:
    types: [opened, synchronize, reopened]

permissions:
  contents: read
  pull-requests: write
  issues: write

jobs:
  ai-review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0  # Needed for diff context

      - name: Run AI Code Review
        uses: yourusername/ai-code-review-action@v1
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          openai-api-key: ${{ secrets.OPENAI_API_KEY }}
          # OR anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
          model: gpt-4o-mini  # or claude-3-5-sonnet-20241022
          max-tokens: 4000
          severity-threshold: medium
          exclude-patterns: '*.md,*.txt,*.json,*.lock,package-lock.yaml'
          custom-instructions: |
            Focus on:
            - Security vulnerabilities (SQL injection, XSS, auth bypass)
            - Performance issues (N+1 queries, memory leaks, inefficient loops)
            - TypeScript best practices (strict types, no any, proper generics)
            - React/Next.js patterns (server components, hooks rules, suspense)
            - Test coverage gaps
```

### 2. Add API Key as Secret

Repository Settings → Secrets and variables → Actions → New repository secret:
- Name: `OPENAI_API_KEY` (or `ANTHROPIC_API_KEY`)
- Value: Your API key

### 3. Done!

Open a PR → Action runs automatically → Comments appear on changed lines

---

## Configuration Options

| Input | Required | Default | Description |
|-------|----------|---------|-------------|
| `github-token` | Yes | `${{ secrets.GITHUB_TOKEN }}` | GitHub token for API access |
| `openai-api-key` | No* | - | OpenAI API key |
| `anthropic-api-key` | No* | - | Anthropic API key |
| `model` | No | `gpt-4o-mini` | Model to use (see supported models) |
| `max-tokens` | No | `4000` | Max tokens per review |
| `temperature` | No | `0.1` | LLM temperature (0-1) |
| `severity-threshold` | No | `medium` | Minimum severity to comment: low/medium/high/critical |
| `exclude-patterns` | No | `*.md,*.txt,*.json,*.lock` | Glob patterns to skip |
| `include-patterns` | No | `**/*` | Glob patterns to include |
| `custom-instructions` | No | - | Additional instructions for the LLM |
| `review-title` | No | `🤖 AI Code Review` | Title for the review |
| `comment-mode` | No | `inline` | `inline` (per-line) or `summary` (single comment) |
| `max-files` | No | `20` | Maximum files to review per PR |
| `max-lines-per-file` | No | `500` | Maximum lines per file to review |
| `fail-on-critical` | No | `false` | Fail workflow if critical issues found |

*One of `openai-api-key` or `anthropic-api-key` is required.

---

## Supported Models

### OpenAI
| Model | Cost (per 1K tokens) | Best For |
|-------|---------------------|----------|
| `gpt-4o` | $5.00 / $15.00 | Highest accuracy, complex codebases |
| `gpt-4o-mini` | $0.15 / $0.60 | **Best value** - Recommended default |
| `gpt-4-turbo` | $10.00 / $30.00 | High accuracy, larger context |
| `gpt-3.5-turbo` | $0.50 / $1.50 | Budget option, simple reviews |

### Anthropic
| Model | Cost (per 1K tokens) | Best For |
|-------|---------------------|----------|
| `claude-3-5-sonnet-20241022` | $3.00 / $15.00 | **Best balance** - Excellent code understanding |
| `claude-3-opus-20240229` | $15.00 / $75.00 | Highest accuracy, complex reasoning |
| `claude-3-haiku-20240307` | $0.25 / $1.25 | Fast, budget-friendly |

---

## Example Configurations

### For React/TypeScript Projects
```yaml
- uses: yourusername/ai-code-review-action@v1
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
    model: claude-3-5-sonnet-20241022
    custom-instructions: |
      Expert React/TypeScript reviewer. Check for:
      - React hooks rules violations
      - Server Component vs Client Component boundaries
      - TypeScript strict mode compliance (no any, proper generics)
      - Performance: unnecessary re-renders, missing memo/useCallback
      - Accessibility (ARIA, semantic HTML, focus management)
      - Next.js 14 App Router patterns (Server Actions, caching, streaming)
```

### For Security-Focused Review
```yaml
- uses: yourusername/ai-code-review-action@v1
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    openai-api-key: ${{ secrets.OPENAI_API_KEY }}
    model: gpt-4o
    severity-threshold: high
    custom-instructions: |
      Security auditor. Only report HIGH/CRITICAL issues:
      - Authentication/authorization bypasses
      - Injection vulnerabilities (SQL, NoSQL, LDAP, command)
      - XSS/CSRF vulnerabilities
      - Secrets exposure (API keys, tokens, passwords)
      - Insecure crypto (weak algorithms, hardcoded keys)
      - Path traversal, SSRF, XXE
      - Insecure deserialization
```

### For Budget-Conscious Teams
```yaml
- uses: yourusername/ai-code-review-action@v1
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    openai-api-key: ${{ secrets.OPENAI_API_KEY }}
    model: gpt-3.5-turbo
    max-tokens: 2000
    max-files: 10
    max-lines-per-file: 300
    severity-threshold: medium
    exclude-patterns: '*.test.ts,*.spec.ts,*.md,*.json,*.lock,dist/**,build/**'
```

### Monorepo Configuration
```yaml
- uses: yourusername/ai-code-review-action@v1
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
    model: claude-3-haiku-20240307
    include-patterns: 'packages/**/*.ts,apps/**/*.tsx'
    exclude-patterns: 'packages/ui/**,packages/config/**'
    max-files: 15
```

---

## Output Format

### Inline Comments (Default)
Comments appear directly on the relevant lines in the PR:

```
🤖 AI Code Review - Security Issue (HIGH)
------------------------------------------
**Issue**: Potential SQL injection in user query
**Line**: 42
**Code**: `const user = await db.query(\`SELECT * FROM users WHERE id = ${id}\`)`

**Explanation**: Using string interpolation for SQL queries allows SQL injection. 
User-controlled input `id` is directly concatenated into the query.

**Fix**: Use parameterized queries:
\`\`\`typescript
const user = await db.query('SELECT * FROM users WHERE id = $1', [id]);
\`\`\`

**References**: OWASP Top 10 A03:2021 – Injection
```

### Summary Comment (Alternative)
Single comment at PR level with all findings grouped by severity.

---

## Cost Estimation

| PR Size | Model | Est. Cost/PR | Monthly (50 PRs) |
|---------|-------|--------------|------------------|
| Small (5 files, 200 lines) | gpt-4o-mini | $0.02 | $1.00 |
| Medium (15 files, 1000 lines) | gpt-4o-mini | $0.08 | $4.00 |
| Large (30 files, 3000 lines) | gpt-4o-mini | $0.20 | $10.00 |
| Medium | claude-3-5-sonnet | $0.25 | $12.50 |
| Large | claude-3-5-sonnet | $0.60 | $30.00 |

**Recommendation**: Start with `gpt-4o-mini` - excellent quality at 1/50th the cost of GPT-4.

---

## Advanced: Custom Prompts

Create `.github/ai-review-prompt.md` in your repo:

```markdown
# Custom AI Review Instructions

## Role
You are a Senior Staff Engineer reviewing code for a high-growth B2B SaaS company.

## Focus Areas (Priority Order)
1. **Security** - Auth, injection, secrets, crypto
2. **Correctness** - Logic bugs, edge cases, null handling
3. **Performance** - DB queries, algorithms, memory, bundle size
4. **Maintainability** - Coupling, duplication, naming, architecture
5. **Type Safety** - Strict TS, generics, inference
6. **Testing** - Coverage, quality, determinism

## Project Context
- Stack: Next.js 14, React 18, TypeScript, Tailwind, Prisma, PostgreSQL
- Architecture: Feature-based, Server Components by default
- Auth: Clerk (server-side), Row-level security in DB
- Testing: Vitest (unit), Playwright (E2E)

## Anti-Patterns to Flag
- `any` type usage (except test files)
- Client Components without `'use client'` justification
- Direct DB access in components (use Server Actions)
- Missing error boundaries
- Hardcoded strings (use i18n)
- Console.log in production code

## Output Format
For each issue:
- **Severity**: CRITICAL/HIGH/MEDIUM/LOW
- **Category**: Security/Correctness/Performance/Maintainability/Types/Testing
- **File:Line** reference
- **Code snippet** (3 lines context)
- **Explanation** (2-3 sentences)
- **Suggested fix** (code example)
- **Reference** (link to docs/OWASP/pattern name)
```

Reference in workflow:
```yaml
custom-instructions: |
  ${{ github.workspace }}/.github/ai-review-prompt.md
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "API key invalid" | Verify secret name matches exactly, no extra spaces |
| "Rate limited" | Reduce `max-files`, `max-tokens`, or upgrade API plan |
| "Context too large" | Reduce `max-lines-per-file`, add more `exclude-patterns` |
| No comments posted | Check `permissions: pull-requests: write` in workflow |
| Reviews too verbose | Increase `severity-threshold` to `high` |
| False positives | Add project-specific context to `custom-instructions` |

---

## Development

### Local Testing
```bash
# Install dependencies
npm install

# Build
npm run build

# Test locally with act (requires Docker)
act pull_request -s GITHUB_TOKEN=$GITHUB_TOKEN -s OPENAI_API_KEY=$OPENAI_API_KEY
```

### Project Structure
```
ai-code-review-action/
├── src/
│   ├── main.ts           # Entry point
│   ├── review.ts         # Core review logic
│   ├── github.ts         # GitHub API helpers
│   ├── llm/
│   │   ├── openai.ts     # OpenAI client
│   │   └── anthropic.ts  # Anthropic client
│   ├── diff.ts           # Diff parsing
│   └── types.ts          # Type definitions
├── .github/workflows/    # Self-test workflow
├── tests/                # Unit tests
├── package.json
├── tsconfig.json
└── action.yml            # GitHub Action metadata
```

---

## License

MIT - Free for personal and commercial use.

---

## Contributing

1. Fork the repository
2. Create feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit PR

---

## Support

- 📖 [Documentation](https://github.com/yourusername/ai-code-review-action/docs)
- 🐛 [Issue Tracker](https://github.com/yourusername/ai-code-review-action/issues)
- 💬 [Discussions](https://github.com/yourusername/ai-code-review-action/discussions)

---

## Changelog

### v1.0.0 (2024-12-12)
- Initial release
- OpenAI + Anthropic support
- Inline comments + summary mode
- Configurable severity thresholds
- Custom instructions support
- Cost controls (token limits, file limits)