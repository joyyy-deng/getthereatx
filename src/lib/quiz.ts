import type { Quiz, QuizResult } from '../content/schema';

/** Answers so far: question id → option id. */
export type QuizAnswers = Record<string, string>;

/**
 * Pick the result for a set of answers (Figma "How the quiz picks your result"):
 * each answer adds a vote to the results it lists, and the most votes wins.
 *
 * Ties go to the result the later answers favor: walking back from the last
 * question, the first answer that votes for some of the tied results (but not
 * all of them) narrows the tie to those. If that never settles it, the result
 * listed first in quiz.json wins.
 */
export function scoreQuiz(quiz: Quiz, answers: QuizAnswers): QuizResult {
  const votesFor = (questionId: string): string[] => {
    const question = quiz.questions.find((q) => q.id === questionId);
    return question?.options.find((o) => o.id === answers[questionId])?.votes ?? [];
  };

  const tally = new Map(quiz.results.map((r) => [r.id, 0]));
  for (const q of quiz.questions) for (const id of votesFor(q.id)) tally.set(id, (tally.get(id) ?? 0) + 1);

  const top = Math.max(...tally.values());
  let tied = quiz.results.filter((r) => tally.get(r.id) === top);

  for (const q of [...quiz.questions].reverse()) {
    if (tied.length === 1) break;
    const votes = votesFor(q.id);
    const favored = tied.filter((r) => votes.includes(r.id));
    if (favored.length > 0 && favored.length < tied.length) tied = favored;
  }
  return tied[0]!;
}
