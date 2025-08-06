// Jest setup file

// Mock react-native modules
jest.mock('react-native', () => ({
  Platform: {
    OS: 'web',
  },
  StyleSheet: {
    create: (styles: any) => styles,
  },
  View: 'View',
  Text: 'Text',
  ScrollView: 'ScrollView',
  Alert: {
    alert: jest.fn(),
  },
  BackHandler: {
    addEventListener: jest.fn(),
  },
  Share: {
    share: jest.fn(),
  },
}));

// Mock Firebase
jest.mock('../services/firebase', () => ({
  auth: {},
  db: {},
  storage: {},
  functions: {},
}));

// Mock Expo modules
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('notification-id')),
  cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
}));

// Mock React Navigation
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    replace: jest.fn(),
  }),
  useRoute: () => ({
    params: {},
  }),
  useFocusEffect: jest.fn(),
}));

// Mock Zustand stores
jest.mock('../store/useTestStore', () => ({
  useTestStore: () => ({
    currentTest: null,
    currentAttempt: null,
    questions: [],
    timeRemaining: 0,
    isSubmitting: false,
    setCurrentTest: jest.fn(),
    setCurrentAttempt: jest.fn(),
    setQuestions: jest.fn(),
    setTimeRemaining: jest.fn(),
    setIsSubmitting: jest.fn(),
    startTest: jest.fn(),
    saveAnswer: jest.fn(),
    autoSaveProgress: jest.fn(),
    submitTest: jest.fn(),
    startTimer: jest.fn(),
    stopTimer: jest.fn(),
  }),
}));

// Global test timeout
jest.setTimeout(10000);

