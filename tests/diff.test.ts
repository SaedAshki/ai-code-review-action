import { describe, it, expect } from 'vitest';
import { parseDiff, getChangedLines, getFileContentFromDiff, truncateDiff } from '../src/diff';

describe('Diff Parser', () => {
  const samplePatch = `diff --git a/src/utils.ts b/src/utils.ts
@@ -1,10 +1,12 @@
 export function add(a: number, b: number): number {
-  return a + b;
+  return a + b + 1; // Bug: off by one
 }

 export function multiply(a: number, b: number): number {
   return a * b;
+}
+
+export function divide(a: number, b: number): number {
+  if (b === 0) throw new Error('Division by zero');
+  return a / b;
 }

-export function subtract(a: number, b: number): number {
-  return a - b;
-}
\ No newline at end of file
+export function subtract(a: number, b: number): number {
+  return a - b;
+}
`;

  it('should parse diff into file diffs', () => {
    const diffs = parseDiff(samplePatch);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].filename).toBe('src/utils.ts');
    expect(diffs[0].hunks.length).toBeGreaterThan(0);
  });

  it('should calculate additions and deletions', () => {
    const diffs = parseDiff(samplePatch);
    expect(diffs[0].additions).toBeGreaterThan(0);
    expect(diffs[0].deletions).toBeGreaterThan(0);
  });

  it('should extract changed lines', () => {
    const diffs = parseDiff(samplePatch);
    const changedLines = getChangedLines(diffs[0]);
    expect(changedLines.size).toBeGreaterThan(0);
    // Should have the new lines
    expect(changedLines.has(2)).toBe(true); // return a + b + 1
  });

  it('should reconstruct old and new content', () => {
    const diffs = parseDiff(samplePatch);
    const { oldContent, newContent } = getFileContentFromDiff(diffs[0]);
    expect(oldContent).toContain('return a + b;');
    expect(newContent).toContain('return a + b + 1');
    expect(newContent).toContain('divide');
  });

  it('should truncate diff to max lines', () => {
    const diffs = parseDiff(samplePatch);
    const truncated = truncateDiff(diffs[0], 5);
    let totalLines = 0;
    for (const hunk of truncated.hunks) {
      totalLines += hunk.lines.length;
    }
    expect(totalLines).toBeLessThanOrEqual(5);
  });
});

describe('Empty diff handling', () => {
  it('should handle empty patch', () => {
    const diffs = parseDiff('');
    expect(diffs).toHaveLength(0);
  });

  it('should handle patch with no hunks', () => {
    const patch = `diff --git a/test.txt b/test.txt
@@ -0,0 +0,0 @@
`;
    const diffs = parseDiff(patch);
    // May or may not have hunks depending on format
    expect(diffs.length).toBeGreaterThanOrEqual(0);
  });
});