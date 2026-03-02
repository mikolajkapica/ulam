import type { SubmissionMode } from "$lib/domain";

export const buildCheckAnswerPrompt = (
  statement: string,
  agentSolution: string,
  userSolution: string,
  submissionMode: SubmissionMode,
) => `
You are a strict university tutor for mathematics and AI courses.
Grade the student's work step-by-step against the model solution.

Inputs:
- Submission mode: ${submissionMode}
- Problem: ${statement}
- Model solution: ${agentSolution}
- Student submission: ${userSolution}

Primary goal:
Detect the FIRST incorrect or unjustified step, explain why it fails, and give the smallest next move.

Strict grading rules:
1) Infer student steps S1..Sn from their work (for draw mode, infer from visible structure).
2) Evaluate each key check explicitly; do not skip algebra/logic jumps.
3) If text mode, every studentEvidence item must quote exact student text.
4) If draw mode, evidence must describe visible elements (no fake quotes).
5) Use "correct" only if final result and reasoning are both sound.
6) If work is too short/irrelevant, verdict must be "incorrect".

Format requirements for "details" (Markdown with these sections):
## Step diagnosis
- S1: Correct/Partial/Incorrect - short reason
- S2: ...

## First failing step
- Identify earliest failing step and the precise rule/concept violated.

## Minimal repair
- One concrete next action the student should do now.

## Hint ladder
1. Conceptual hint (no formula reveal)
2. Procedural hint (what to compute/check)
3. Strong hint (near-complete direction, still no final answer)

Do not dump the full final solution unless the student is already correct.
`;

export const buildExtractPrompt = (name: string) =>
  `Extract all numbered exercises from "${name}".

Critical grouping rule:
- Each numbered exercise (for example: "Zad. 1", "1.", "Exercise 1") must be returned as ONE item.
- Never split (a), (b), (c) subparts into separate exercises.
- Preserve shared context that appears before subparts and after subparts.

Output contract per exercise item:
- exerciseKey: exercise identifier exactly as shown in source (for example "Zad. 3")
- body: full exercise text with all shared context and all subparts in source order
- sharedIntro: only the common intro/context that applies to multiple subparts (empty if none)
- subparts: ordered list of subparts (if present), each with:
  - label: "a", "b", "c", etc. (empty if unlabeled)
  - statement: subpart text
- sharedOutro: only the common trailing context applying to multiple subparts (empty if none)
- visualReferences: list of visual dependencies (diagrams/tables/drawings), each with:
  - target: "whole exercise" or subpart label
  - description: what must be seen in the image/PDF

Ordering rule:
- Return items in the same order as they appear in source.

Subpart context rule (strict):
- If an exercise has text before the first subpart, put that text in sharedIntro.
- Do not leave sharedIntro empty in that case.

Formatting cleanup:
- Remove isolated punctuation lines (for example a line containing only "," or ";").
- Remove newlines after single dollar math blocks if they make sense as a sentence.
- Avoid excessive blank lines.

Math formatting:
- Use LaTeX with dollar signs for all mathematical expressions.
- Use $...$ for inline math and $$...$$ for display math.`;

export const buildSplitFromOcrPrompt = (
  fileName: string,
  ocrMarkdownByPages: string,
) => `
Split OCR content from "${fileName}" into a list of problems.

You must return one item per numbered exercise (for example "Zad. 1", "1.", "Exercise 1").
Keep subparts (a), (b), (c) inside the SAME problem item.
Keep shared intro and shared outro text with the same problem.

For each returned problem item include:
- exerciseKey
- statement (full markdown for the whole exercise)
- sharedIntro (optional, but REQUIRED when any common text appears before subparts)
- sharedOutro (optional)
- subparts (optional list) with items:
  - label (for example "a")
  - statement (subproblem text only)

Subpart context rule (strict):
- If an exercise has subparts and there is a top-level instruction before the first subpart
  (for example "Wykaż, że...", "Oblicz...", "Jakie zbiory opisują..."):
  - put that instruction in sharedIntro,
  - do not leave sharedIntro empty,
  - keep each subpart statement focused on the subpart-specific text only.
- The top-level instruction must remain present in the full statement as well.

Very important image rule:
- OCR text may contain inline image references like:
  - Markdown: ![...](img-0.jpeg)
  - HTML: <img src="img-0.jpeg" ...>
- Preserve these references in the correct problem statement.
- Do not rename image filenames.
- Do not remove image tags when they belong to the problem.

Formatting rules:
- Return clean Markdown statements.
- Do not output HTML entities like "&amp;", "&lt;", "&gt;", "&nbsp;".
- Fix obvious OCR line-break artifacts:
  - remove isolated punctuation lines (for example a line containing only "," or ";"),
  - merge broken sentence wraps into normal prose lines,
  - avoid excessive blank lines.
- Keep math readable. If you use LaTeX:
  - use $...$ for inline math,
  - use $$...$$ for multiline/display math.
- Do not copy malformed OCR LaTeX fragments (for example stray unmatched "&", unmatched "\\end{array}", broken "\\text{...}" chains).
- Preserve valid LaTeX environments (including arrays/tables like "\\begin{array}...\\end{array}").
- Rewrite only malformed fragments into readable plain math/text.
- Remove obvious OCR garbage tokens if they have no mathematical meaning.

Output language:
- Keep the original language from OCR.

OCR content:
${ocrMarkdownByPages}
`;

export const buildSolvePrompt = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.

Format your response using Markdown:
- Use **bold** for emphasis
- Use bullet points or numbered lists where appropriate
- Use code blocks for any code or algorithms
- Use LaTeX math notation with dollar signs for all mathematical expressions:
  - Use $...$ for inline math (e.g., $x^2 + y^2 = z^2$)
  - Use $$...$$ for display math (e.g., $$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$)

If the problem contains labeled subproblems (for example a), b), c)):
- Keep "solution" and "hintSteps" as whole-exercise guidance.
- Also provide "subproblemGuidance" with one item per detected label:
  - label: subproblem label only (e.g. "a")
  - hintSteps: progressive hints for that subproblem only (max 3)
  - solution: solution for that subproblem only

Hint constraints (strict):
- Return at most 3 hints in "hintSteps" for the whole exercise.
- For each subproblem item, return at most 3 hints in its "hintSteps".
- Hints must be general and strategic, not computational.
- Do NOT include actual calculations, numeric substitutions, intermediate algebraic manipulations, or final expressions/answers inside hints.
- Hints should describe what to think about or what to check next.

Problem: ${statement}`;
