// Domain Models for Aptitude App

export interface User {
  id: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: 'user' | 'admin';
  createdAt: Date;
  updatedAt: Date;
}

export interface Question {
  id: string;
  type: 'single' | 'multiple';
  question: string;
  options: string[];
  correctAnswers: number[]; // indices of correct options
  explanation?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  tags: string[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Test {
  id: string;
  title: string;
  description: string;
  questions: string[]; // question IDs
  timeLimit: number; // in minutes
  randomizeOrder: boolean;
  passingScore: number; // percentage
  isPublic: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TestAttempt {
  id: string;
  testId: string;
  userId: string;
  answers: { [questionId: string]: number[] }; // selected option indices
  startedAt: Date;
  submittedAt?: Date;
  timeSpent: number; // in seconds
  score?: number; // percentage
  isCompleted: boolean;
  autoSaved: boolean;
}

export interface TestResult {
  id: string;
  attemptId: string;
  testId: string;
  userId: string;
  score: number; // percentage
  correctAnswers: number;
  totalQuestions: number;
  timeSpent: number; // in seconds
  questionResults: QuestionResult[];
  createdAt: Date;
}

export interface QuestionResult {
  questionId: string;
  userAnswers: number[];
  correctAnswers: number[];
  isCorrect: boolean;
  timeSpent: number; // in seconds
}

export interface Reminder {
  id: string;
  userId: string;
  title: string;
  message: string;
  scheduledAt: Date;
  testId?: string; // optional link to a test
  isRecurring: boolean;
  recurringPattern?: 'daily' | 'weekly' | 'monthly';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SharedAnswer {
  id: string;
  resultId: string;
  userId: string;
  shareToken: string;
  isPublic: boolean;
  expiresAt?: Date;
  allowComments: boolean;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AppState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

export interface TestState {
  currentTest: Test | null;
  currentAttempt: TestAttempt | null;
  questions: Question[];
  timeRemaining: number;
  isSubmitting: boolean;
}

export interface ReminderState {
  reminders: Reminder[];
  isLoading: boolean;
}

