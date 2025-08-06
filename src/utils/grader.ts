import { Question, TestAttempt, TestResult, QuestionResult } from '../types';

export interface GradingResult {
  score: number; // percentage
  correctAnswers: number;
  totalQuestions: number;
  questionResults: QuestionResult[];
}

/**
 * Grade a test attempt and return detailed results
 */
export const gradeTestAttempt = (
  questions: Question[],
  attempt: TestAttempt,
  questionTimings?: { [questionId: string]: number }
): GradingResult => {
  const questionResults: QuestionResult[] = [];
  let correctAnswers = 0;

  questions.forEach((question) => {
    const userAnswers = attempt.answers[question.id] || [];
    const correctAnswerIndices = question.correctAnswers;
    
    const isCorrect = isAnswerCorrect(userAnswers, correctAnswerIndices);
    
    if (isCorrect) {
      correctAnswers++;
    }

    questionResults.push({
      questionId: question.id,
      userAnswers,
      correctAnswers: correctAnswerIndices,
      isCorrect,
      timeSpent: questionTimings?.[question.id] || 0,
    });
  });

  const totalQuestions = questions.length;
  const score = totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;

  return {
    score: Math.round(score * 100) / 100, // Round to 2 decimal places
    correctAnswers,
    totalQuestions,
    questionResults,
  };
};

/**
 * Check if user's answer is correct
 */
export const isAnswerCorrect = (userAnswers: number[], correctAnswers: number[]): boolean => {
  if (userAnswers.length !== correctAnswers.length) {
    return false;
  }

  const sortedUserAnswers = [...userAnswers].sort();
  const sortedCorrectAnswers = [...correctAnswers].sort();

  return sortedUserAnswers.every((answer, index) => answer === sortedCorrectAnswers[index]);
};

/**
 * Calculate partial credit for multiple choice questions
 */
export const calculatePartialCredit = (userAnswers: number[], correctAnswers: number[]): number => {
  if (userAnswers.length === 0) return 0;

  const correctSelected = userAnswers.filter(answer => correctAnswers.includes(answer)).length;
  const incorrectSelected = userAnswers.filter(answer => !correctAnswers.includes(answer)).length;
  const totalCorrect = correctAnswers.length;

  // Partial credit formula: (correct selections - incorrect selections) / total correct
  const partialScore = Math.max(0, (correctSelected - incorrectSelected) / totalCorrect);
  return Math.round(partialScore * 100) / 100;
};

/**
 * Generate analytics for test results
 */
export const generateTestAnalytics = (results: TestResult[]) => {
  if (results.length === 0) {
    return {
      averageScore: 0,
      highestScore: 0,
      lowestScore: 0,
      totalAttempts: 0,
      passRate: 0,
    };
  }

  const scores = results.map(result => result.score);
  const averageScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const highestScore = Math.max(...scores);
  const lowestScore = Math.min(...scores);
  const passRate = scores.filter(score => score >= 70).length / scores.length * 100; // Assuming 70% is passing

  return {
    averageScore: Math.round(averageScore * 100) / 100,
    highestScore,
    lowestScore,
    totalAttempts: results.length,
    passRate: Math.round(passRate * 100) / 100,
  };
};

/**
 * Calculate time efficiency score
 */
export const calculateTimeEfficiency = (timeSpent: number, timeLimit: number): number => {
  if (timeLimit <= 0) return 100;
  
  const efficiency = Math.max(0, (timeLimit - timeSpent) / timeLimit * 100);
  return Math.round(efficiency * 100) / 100;
};

