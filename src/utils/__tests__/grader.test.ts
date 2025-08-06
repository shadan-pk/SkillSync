import {
  gradeTestAttempt,
  isAnswerCorrect,
  calculatePartialCredit,
  generateTestAnalytics,
  calculateTimeEfficiency,
} from '../grader';
import { Question, TestAttempt, TestResult } from '../../types';

describe('Grader Utility', () => {
  const mockQuestions: Question[] = [
    {
      id: 'q1',
      type: 'single',
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswers: [1], // Index 1 = '4'
      difficulty: 'easy',
      category: 'Math',
      tags: ['arithmetic'],
      createdBy: 'user1',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'q2',
      type: 'multiple',
      question: 'Which are prime numbers?',
      options: ['2', '3', '4', '5'],
      correctAnswers: [0, 1, 3], // Indices 0, 1, 3 = '2', '3', '5'
      difficulty: 'medium',
      category: 'Math',
      tags: ['prime', 'numbers'],
      createdBy: 'user1',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'q3',
      type: 'single',
      question: 'What is the capital of France?',
      options: ['London', 'Berlin', 'Paris', 'Madrid'],
      correctAnswers: [2], // Index 2 = 'Paris'
      difficulty: 'easy',
      category: 'Geography',
      tags: ['capitals', 'europe'],
      createdBy: 'user1',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const mockAttempt: TestAttempt = {
    id: 'attempt1',
    testId: 'test1',
    userId: 'user1',
    answers: {
      q1: [1], // Correct
      q2: [0, 1], // Partially correct (missing 3)
      q3: [0], // Incorrect
    },
    startedAt: new Date(),
    timeSpent: 300, // 5 minutes
    isCompleted: true,
    autoSaved: true,
  };

  describe('isAnswerCorrect', () => {
    it('should return true for correct single choice answer', () => {
      expect(isAnswerCorrect([1], [1])).toBe(true);
    });

    it('should return false for incorrect single choice answer', () => {
      expect(isAnswerCorrect([0], [1])).toBe(false);
    });

    it('should return true for correct multiple choice answer', () => {
      expect(isAnswerCorrect([0, 1, 3], [0, 1, 3])).toBe(true);
      expect(isAnswerCorrect([3, 1, 0], [0, 1, 3])).toBe(true); // Order doesn't matter
    });

    it('should return false for incorrect multiple choice answer', () => {
      expect(isAnswerCorrect([0, 1], [0, 1, 3])).toBe(false); // Missing answer
      expect(isAnswerCorrect([0, 1, 2], [0, 1, 3])).toBe(false); // Wrong answer
    });

    it('should return false for empty answer when answer is required', () => {
      expect(isAnswerCorrect([], [1])).toBe(false);
    });

    it('should handle edge cases', () => {
      expect(isAnswerCorrect([], [])).toBe(true); // Both empty
      expect(isAnswerCorrect([0], [])).toBe(false); // User answered but no correct answer
    });
  });

  describe('calculatePartialCredit', () => {
    it('should return 0 for empty answer', () => {
      expect(calculatePartialCredit([], [0, 1, 2])).toBe(0);
    });

    it('should return 1 for completely correct answer', () => {
      expect(calculatePartialCredit([0, 1, 2], [0, 1, 2])).toBe(1);
    });

    it('should return partial credit for partially correct answer', () => {
      // 2 correct out of 3, no incorrect selections
      expect(calculatePartialCredit([0, 1], [0, 1, 2])).toBe(0.67);
    });

    it('should penalize incorrect selections', () => {
      // 2 correct, 1 incorrect out of 3 total correct
      expect(calculatePartialCredit([0, 1, 3], [0, 1, 2])).toBe(0.33);
    });

    it('should not go below 0', () => {
      // More incorrect than correct
      expect(calculatePartialCredit([3, 4, 5], [0, 1, 2])).toBe(0);
    });
  });

  describe('gradeTestAttempt', () => {
    it('should correctly grade a test attempt', () => {
      const result = gradeTestAttempt(mockQuestions, mockAttempt);

      expect(result.totalQuestions).toBe(3);
      expect(result.correctAnswers).toBe(1); // Only q1 is completely correct
      expect(result.score).toBe(33.33); // 1/3 * 100, rounded to 2 decimals
      expect(result.questionResults).toHaveLength(3);

      // Check individual question results
      expect(result.questionResults[0].isCorrect).toBe(true); // q1
      expect(result.questionResults[1].isCorrect).toBe(false); // q2 (partial)
      expect(result.questionResults[2].isCorrect).toBe(false); // q3
    });

    it('should handle empty test', () => {
      const emptyAttempt: TestAttempt = {
        ...mockAttempt,
        answers: {},
      };

      const result = gradeTestAttempt(mockQuestions, emptyAttempt);

      expect(result.totalQuestions).toBe(3);
      expect(result.correctAnswers).toBe(0);
      expect(result.score).toBe(0);
    });

    it('should handle test with no questions', () => {
      const result = gradeTestAttempt([], mockAttempt);

      expect(result.totalQuestions).toBe(0);
      expect(result.correctAnswers).toBe(0);
      expect(result.score).toBe(0);
      expect(result.questionResults).toHaveLength(0);
    });

    it('should include question timings when provided', () => {
      const questionTimings = {
        q1: 60,
        q2: 120,
        q3: 90,
      };

      const result = gradeTestAttempt(mockQuestions, mockAttempt, questionTimings);

      expect(result.questionResults[0].timeSpent).toBe(60);
      expect(result.questionResults[1].timeSpent).toBe(120);
      expect(result.questionResults[2].timeSpent).toBe(90);
    });
  });

  describe('generateTestAnalytics', () => {
    const mockResults: TestResult[] = [
      {
        id: 'result1',
        attemptId: 'attempt1',
        testId: 'test1',
        userId: 'user1',
        score: 85,
        correctAnswers: 8,
        totalQuestions: 10,
        timeSpent: 600,
        questionResults: [],
        createdAt: new Date(),
      },
      {
        id: 'result2',
        attemptId: 'attempt2',
        testId: 'test1',
        userId: 'user2',
        score: 65,
        correctAnswers: 6,
        totalQuestions: 10,
        timeSpent: 720,
        questionResults: [],
        createdAt: new Date(),
      },
      {
        id: 'result3',
        attemptId: 'attempt3',
        testId: 'test1',
        userId: 'user3',
        score: 90,
        correctAnswers: 9,
        totalQuestions: 10,
        timeSpent: 480,
        questionResults: [],
        createdAt: new Date(),
      },
    ];

    it('should calculate correct analytics', () => {
      const analytics = generateTestAnalytics(mockResults);

      expect(analytics.totalAttempts).toBe(3);
      expect(analytics.averageScore).toBe(80); // (85 + 65 + 90) / 3
      expect(analytics.highestScore).toBe(90);
      expect(analytics.lowestScore).toBe(65);
      expect(analytics.passRate).toBe(66.67); // 2 out of 3 passed (assuming 70% is passing)
    });

    it('should handle empty results', () => {
      const analytics = generateTestAnalytics([]);

      expect(analytics.totalAttempts).toBe(0);
      expect(analytics.averageScore).toBe(0);
      expect(analytics.highestScore).toBe(0);
      expect(analytics.lowestScore).toBe(0);
      expect(analytics.passRate).toBe(0);
    });

    it('should handle single result', () => {
      const analytics = generateTestAnalytics([mockResults[0]]);

      expect(analytics.totalAttempts).toBe(1);
      expect(analytics.averageScore).toBe(85);
      expect(analytics.highestScore).toBe(85);
      expect(analytics.lowestScore).toBe(85);
      expect(analytics.passRate).toBe(100);
    });
  });

  describe('calculateTimeEfficiency', () => {
    it('should calculate efficiency correctly', () => {
      expect(calculateTimeEfficiency(300, 600)).toBe(50); // Used half the time
      expect(calculateTimeEfficiency(600, 600)).toBe(0); // Used all the time
      expect(calculateTimeEfficiency(0, 600)).toBe(100); // Used no time (perfect efficiency)
    });

    it('should handle edge cases', () => {
      expect(calculateTimeEfficiency(300, 0)).toBe(100); // No time limit
      expect(calculateTimeEfficiency(700, 600)).toBe(0); // Overtime (can't be negative)
    });

    it('should round to 2 decimal places', () => {
      expect(calculateTimeEfficiency(200, 600)).toBe(66.67); // (600-200)/600 * 100
    });
  });

  describe('Integration tests', () => {
    it('should handle a complete test scenario', () => {
      const perfectAttempt: TestAttempt = {
        id: 'perfect',
        testId: 'test1',
        userId: 'user1',
        answers: {
          q1: [1],
          q2: [0, 1, 3],
          q3: [2],
        },
        startedAt: new Date(),
        timeSpent: 180,
        isCompleted: true,
        autoSaved: true,
      };

      const result = gradeTestAttempt(mockQuestions, perfectAttempt);

      expect(result.score).toBe(100);
      expect(result.correctAnswers).toBe(3);
      expect(result.totalQuestions).toBe(3);
      expect(result.questionResults.every(qr => qr.isCorrect)).toBe(true);
    });

    it('should handle mixed question types correctly', () => {
      const mixedAttempt: TestAttempt = {
        id: 'mixed',
        testId: 'test1',
        userId: 'user1',
        answers: {
          q1: [1], // Correct single choice
          q2: [0, 1, 2], // Incorrect multiple choice (includes wrong answer)
          q3: [2], // Correct single choice
        },
        startedAt: new Date(),
        timeSpent: 240,
        isCompleted: true,
        autoSaved: true,
      };

      const result = gradeTestAttempt(mockQuestions, mixedAttempt);

      expect(result.score).toBe(66.67); // 2/3 correct
      expect(result.correctAnswers).toBe(2);
      expect(result.questionResults[0].isCorrect).toBe(true);
      expect(result.questionResults[1].isCorrect).toBe(false);
      expect(result.questionResults[2].isCorrect).toBe(true);
    });
  });
});

