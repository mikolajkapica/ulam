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
  `Extract all exercises from "${name}". Each numbered exercise (e.g. "Zad. 1", "Zad. 2") is ONE problem — keep all sub-parts (a), (b), (c) etc. together as a single statement. Do NOT split sub-parts into separate problems.

IMPORTANT: Use LaTeX math notation with dollar signs for all mathematical expressions in the extracted statements:
- Use $...$ for inline math (e.g., $x^2 + y^2 = z^2$)
- Use $$...$$ for display math (e.g., $$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$)`;

export const buildSolvePrompt = (statement: string) => `
Provide a detailed solution and progressive hints for this problem.

Format your response using Markdown:
- Use **bold** for emphasis
- Use bullet points or numbered lists where appropriate
- Use code blocks for any code or algorithms
- Use LaTeX math notation with dollar signs for all mathematical expressions:
  - Use $...$ for inline math (e.g., $x^2 + y^2 = z^2$)
  - Use $$...$$ for display math (e.g., $$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$)

Problem: ${statement}`;
