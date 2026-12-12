import { FileDiff } from './types';

export function parseDiff(patch: string): ParsedDiff[] {
  const files: ParsedDiff[] = [];
  const fileRegex = /^diff --git a\/(.+?) b\/(.+?)$/gm;
  let match: RegExpExecArray | null;

  while ((match = fileRegex.exec(patch)) !== null) {
    const filePath = match[1];
    const filePatchStart = match.index + match[0].length;
    const nextMatch = fileRegex.exec(patch);
    const filePatchEnd = nextMatch ? nextMatch.index : patch.length;
    fileRegex.lastIndex = filePatchStart; // Reset for next iteration

    const filePatch = patch.slice(filePatchStart, filePatchEnd).trim();
    const parsed = parseFilePatch(filePath, filePatch);
    if (parsed) files.push(parsed);
  }

  return files;
}

export interface ParsedDiff {
  filename: string;
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
}

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

function parseFilePatch(filePath: string, patch: string): ParsedDiff | null {
  const hunkRegex = /^@@ -(\d+),(\d+) \+(\d+),(\d+) @@/gm;
  const hunks: DiffHunk[] = [];
  let totalAdditions = 0;
  let totalDeletions = 0;

  let match: RegExpExecArray | null;
  let lastIndex = 0;

  while ((match = hunkRegex.exec(patch)) !== null) {
    const oldStart = parseInt(match[1], 10);
    const oldLines = parseInt(match[2], 10);
    const newStart = parseInt(match[3], 10);
    const newLines = parseInt(match[4], 10);

    const hunkStart = match.index + match[0].length;
    hunkRegex.lastIndex = hunkStart;
    const nextMatch = hunkRegex.exec(patch);
    const hunkEnd = nextMatch ? nextMatch.index : patch.length;
    hunkRegex.lastIndex = hunkStart;

    const hunkContent = patch.slice(hunkStart, hunkEnd).trim();
    const { lines, additions, deletions } = parseHunkLines(
      hunkContent,
      oldStart,
      newStart
    );

    hunks.push({
      oldStart,
      oldLines,
      newStart,
      newLines,
      lines,
    });

    totalAdditions += additions;
    totalDeletions += deletions;
  }

  if (hunks.length === 0) return null;

  return {
    filename: filePath,
    hunks,
    additions: totalAdditions,
    deletions: totalDeletions,
  };
}

function parseHunkLines(
  content: string,
  oldStart: number,
  newStart: number
): { lines: DiffLine[]; additions: number; deletions: number } {
  const lines: DiffLine[] = [];
  let oldLineNum = oldStart;
  let newLineNum = newStart;
  let additions = 0;
  let deletions = 0;

  for (const line of content.split('\n')) {
    if (line.startsWith('+')) {
      lines.push({
        type: 'add',
        content: line.slice(1),
        newLineNumber: newLineNum++,
      });
      additions++;
    } else if (line.startsWith('-')) {
      lines.push({
        type: 'remove',
        content: line.slice(1),
        oldLineNumber: oldLineNum++,
      });
      deletions++;
    } else {
      lines.push({
        type: 'context',
        content: line.slice(1),
        oldLineNumber: oldLineNum++,
        newLineNumber: newLineNum++,
      });
    }
  }

  return { lines, additions, deletions };
}

export function getChangedLines(parsedDiff: ParsedDiff): Map<number, string> {
  const changedLines = new Map<number, string>();

  for (const hunk of parsedDiff.hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'add' && line.newLineNumber !== undefined) {
        changedLines.set(line.newLineNumber, line.content);
      }
    }
  }

  return changedLines;
}

export function getFileContentFromDiff(
  parsedDiff: ParsedDiff
): { oldContent: string; newContent: string } {
  const oldLines: string[] = [];
  const newLines: string[] = [];

  for (const hunk of parsedDiff.hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'context' || line.type === 'remove') {
        oldLines.push(line.content);
      }
      if (line.type === 'context' || line.type === 'add') {
        newLines.push(line.content);
      }
    }
  }

  return {
    oldContent: oldLines.join('\n'),
    newContent: newLines.join('\n'),
  };
}

export function filterDiffsByPatterns(
  diffs: FileDiff[],
  includePatterns: string[],
  excludePatterns: string[]
): FileDiff[] {
  return diffs.filter((diff) => {
    const matchesInclude = includePatterns.some((pattern) =>
      minimatch(diff.filename, pattern)
    );
    const matchesExclude = excludePatterns.some((pattern) =>
      minimatch(diff.filename, pattern)
    );
    return matchesInclude && !matchesExclude;
  });
}

function minimatch(filepath: string, pattern: string): boolean {
  const regex = globToRegex(pattern);
  return regex.test(filepath);
}

function globToRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`);
}

export function truncateDiff(
  parsedDiff: ParsedDiff,
  maxLines: number
): ParsedDiff {
  let totalLines = 0;
  const truncatedHunks: DiffHunk[] = [];

  for (const hunk of parsedDiff.hunks) {
    if (totalLines >= maxLines) break;

    const remainingLines = maxLines - totalLines;
    if (hunk.lines.length <= remainingLines) {
      truncatedHunks.push(hunk);
      totalLines += hunk.lines.length;
    } else {
      truncatedHunks.push({
        ...hunk,
        lines: hunk.lines.slice(0, remainingLines),
      });
      totalLines = maxLines;
      break;
    }
  }

  return {
    ...parsedDiff,
    hunks: truncatedHunks,
  };
}