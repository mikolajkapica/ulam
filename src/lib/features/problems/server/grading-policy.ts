import { SUBMISSION_MODE, type SubmissionMode } from "$lib/domain";
import type { CheckAnswerResponse } from "$lib/features/problems/server/contracts";

function isComplexStatement(statement: string) {
  return (
    statement.length >= 180 ||
    /\([a-z]\)/i.test(statement) ||
    /macierz|covariance|udowod|prove|derive|wywniosk|oblicz|joint distribution|rozkład łączny/i.test(
      statement,
    )
  );
}

function hasQuotedTextEvidence(userSolution: string, evidence: string[]) {
  const normalizedUserSolution = userSolution.toLowerCase();
  return evidence.some((item) => {
    const cleaned = item.replace(/[`"'*]/g, "").toLowerCase();
    return cleaned.length >= 4 && normalizedUserSolution.includes(cleaned);
  });
}

export function shouldOverrideCorrectVerdict(input: {
  statement: string;
  userSolution: string;
  submissionMode: SubmissionMode;
  response: CheckAnswerResponse;
}) {
  if (input.response.verdict !== "correct") {
    return false;
  }

  const normalizedUserSolution = input.userSolution.trim();
  const normalizedStudentEvidence = input.response.evidence.studentEvidence.map(
    (item) => item.trim(),
  );

  const sparseTextSubmission =
    input.submissionMode === SUBMISSION_MODE.TEXT &&
    normalizedUserSolution.length <= 3 &&
    isComplexStatement(input.statement);

  const hasEvidenceForCorrect = normalizedStudentEvidence.some(
    (item) => item.length >= 4,
  );

  const hasEvidenceMatchingSubmission =
    input.submissionMode !== SUBMISSION_MODE.TEXT ||
    hasQuotedTextEvidence(normalizedUserSolution, normalizedStudentEvidence);

  return (
    sparseTextSubmission ||
    !hasEvidenceForCorrect ||
    !hasEvidenceMatchingSubmission
  );
}
