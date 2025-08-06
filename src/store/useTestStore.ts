import { create } from 'zustand';
import { Test, TestAttempt, Question, TestState } from '../types';
import { doc, setDoc, getDoc, updateDoc, collection, addDoc } from 'firebase/firestore';
import { db } from '../services/firebase';

interface TestStore extends TestState {
  // Actions
  setCurrentTest: (test: Test | null) => void;
  setCurrentAttempt: (attempt: TestAttempt | null) => void;
  setQuestions: (questions: Question[]) => void;
  setTimeRemaining: (time: number) => void;
  setIsSubmitting: (isSubmitting: boolean) => void;
  
  // Test operations
  startTest: (testId: string, userId: string) => Promise<TestAttempt>;
  saveAnswer: (questionId: string, answers: number[]) => Promise<void>;
  autoSaveProgress: () => Promise<void>;
  submitTest: () => Promise<void>;
  
  // Timer operations
  startTimer: () => void;
  stopTimer: () => void;
  
  // Internal state
  timerId: NodeJS.Timeout | null;
  lastAutoSave: Date | null;
}

export const useTestStore = create<TestStore>((set, get) => ({
  // Initial state
  currentTest: null,
  currentAttempt: null,
  questions: [],
  timeRemaining: 0,
  isSubmitting: false,
  timerId: null,
  lastAutoSave: null,

  // Actions
  setCurrentTest: (test) => set({ currentTest: test }),
  setCurrentAttempt: (attempt) => set({ currentAttempt: attempt }),
  setQuestions: (questions) => set({ questions }),
  setTimeRemaining: (time) => set({ timeRemaining: time }),
  setIsSubmitting: (isSubmitting) => set({ isSubmitting }),

  // Start a new test attempt
  startTest: async (testId: string, userId: string) => {
    const { currentTest } = get();
    if (!currentTest) throw new Error('No test selected');

    const attempt: Omit<TestAttempt, 'id'> = {
      testId,
      userId,
      answers: {},
      startedAt: new Date(),
      timeSpent: 0,
      isCompleted: false,
      autoSaved: false,
    };

    const attemptRef = await addDoc(collection(db, 'testAttempts'), attempt);
    const newAttempt = { ...attempt, id: attemptRef.id } as TestAttempt;
    
    set({ 
      currentAttempt: newAttempt,
      timeRemaining: currentTest.timeLimit * 60, // Convert minutes to seconds
    });

    return newAttempt;
  },

  // Save answer for a question
  saveAnswer: async (questionId: string, answers: number[]) => {
    const { currentAttempt } = get();
    if (!currentAttempt) return;

    const updatedAnswers = {
      ...currentAttempt.answers,
      [questionId]: answers,
    };

    const updatedAttempt = {
      ...currentAttempt,
      answers: updatedAnswers,
    };

    set({ currentAttempt: updatedAttempt });

    // Update in Firestore
    await updateDoc(doc(db, 'testAttempts', currentAttempt.id), {
      answers: updatedAnswers,
      autoSaved: true,
    });
  },

  // Auto-save progress
  autoSaveProgress: async () => {
    const { currentAttempt, timeRemaining } = get();
    if (!currentAttempt) return;

    const timeSpent = currentAttempt.startedAt 
      ? Math.floor((Date.now() - currentAttempt.startedAt.getTime()) / 1000)
      : 0;

    await updateDoc(doc(db, 'testAttempts', currentAttempt.id), {
      answers: currentAttempt.answers,
      timeSpent,
      autoSaved: true,
    });

    set({ lastAutoSave: new Date() });
  },

  // Submit test
  submitTest: async () => {
    const { currentAttempt, currentTest } = get();
    if (!currentAttempt || !currentTest) return;

    set({ isSubmitting: true });

    try {
      const timeSpent = Math.floor((Date.now() - currentAttempt.startedAt.getTime()) / 1000);
      
      await updateDoc(doc(db, 'testAttempts', currentAttempt.id), {
        submittedAt: new Date(),
        timeSpent,
        isCompleted: true,
      });

      // Stop timer
      const { timerId } = get();
      if (timerId) {
        clearInterval(timerId);
        set({ timerId: null });
      }

    } catch (error) {
      console.error('Error submitting test:', error);
      throw error;
    } finally {
      set({ isSubmitting: false });
    }
  },

  // Start timer
  startTimer: () => {
    const { timerId } = get();
    if (timerId) clearInterval(timerId);

    const newTimerId = setInterval(() => {
      const { timeRemaining, autoSaveProgress } = get();
      const newTime = timeRemaining - 1;
      
      set({ timeRemaining: newTime });

      // Auto-save every 10 seconds
      if (newTime % 10 === 0) {
        autoSaveProgress();
      }

      // Auto-submit when time runs out
      if (newTime <= 0) {
        const { submitTest, timerId } = get();
        if (timerId) clearInterval(timerId);
        set({ timerId: null });
        submitTest();
      }
    }, 1000);

    set({ timerId: newTimerId });
  },

  // Stop timer
  stopTimer: () => {
    const { timerId } = get();
    if (timerId) {
      clearInterval(timerId);
      set({ timerId: null });
    }
  },
}));

