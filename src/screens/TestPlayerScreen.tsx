import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert, BackHandler } from 'react-native';
import { 
  Text, 
  Card, 
  Title, 
  Paragraph, 
  Button,
  RadioButton,
  Checkbox,
  ProgressBar,
  Surface,
  IconButton,
  Dialog,
  Portal
} from 'react-native-paper';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import { Test, Question } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useTestStore } from '../store/useTestStore';

const TestPlayerScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { testId } = route.params as { testId: string };
  const { user } = useAuth();
  
  const {
    currentTest,
    currentAttempt,
    questions,
    timeRemaining,
    isSubmitting,
    setCurrentTest,
    setQuestions,
    startTest,
    saveAnswer,
    submitTest,
    startTimer,
    stopTimer,
  } = useTestStore();

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<{ [questionId: string]: number[] }>({});
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load test and questions
  useEffect(() => {
    const loadTestData = async () => {
      try {
        setLoading(true);

        // Load test
        const testDoc = await getDoc(doc(db, 'tests', testId));
        if (!testDoc.exists()) {
          Alert.alert('Error', 'Test not found');
          navigation.goBack();
          return;
        }

        const testData = { id: testDoc.id, ...testDoc.data() } as Test;
        setCurrentTest(testData);

        // Load questions
        const questionsQuery = query(
          collection(db, 'questions'),
          where('__name__', 'in', testData.questions)
        );
        const questionsSnapshot = await getDocs(questionsQuery);
        const questionsData = questionsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Question));

        // Randomize order if specified
        const orderedQuestions = testData.randomizeOrder 
          ? questionsData.sort(() => Math.random() - 0.5)
          : questionsData;

        setQuestions(orderedQuestions);

        // Start test attempt
        if (user) {
          const attempt = await startTest(testId, user.id);
          startTimer();
        }

      } catch (error) {
        console.error('Error loading test:', error);
        Alert.alert('Error', 'Failed to load test');
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    };

    loadTestData();

    return () => {
      stopTimer();
    };
  }, [testId, user]);

  // Handle back button
  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        setShowExitDialog(true);
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription?.remove();
    }, [])
  );

  const currentQuestion = questions[currentQuestionIndex];
  const progress = questions.length > 0 ? (currentQuestionIndex + 1) / questions.length : 0;

  const handleAnswerSelect = async (optionIndex: number) => {
    if (!currentQuestion) return;

    let newAnswers: number[];
    const currentAnswers = selectedAnswers[currentQuestion.id] || [];

    if (currentQuestion.type === 'single') {
      newAnswers = [optionIndex];
    } else {
      // Multiple choice
      if (currentAnswers.includes(optionIndex)) {
        newAnswers = currentAnswers.filter(idx => idx !== optionIndex);
      } else {
        newAnswers = [...currentAnswers, optionIndex];
      }
    }

    setSelectedAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: newAnswers
    }));

    // Auto-save answer
    await saveAnswer(currentQuestion.id, newAnswers);
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleSubmitTest = async () => {
    Alert.alert(
      'Submit Test',
      'Are you sure you want to submit your test? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit',
          style: 'destructive',
          onPress: async () => {
            try {
              await submitTest();
              navigation.replace('TestResult', { 
                resultId: currentAttempt?.id 
              });
            } catch (error) {
              Alert.alert('Error', 'Failed to submit test');
            }
          }
        }
      ]
    );
  };

  const handleExitTest = () => {
    Alert.alert(
      'Exit Test',
      'Your progress will be saved. You can resume this test later.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Exit',
          onPress: () => {
            stopTimer();
            navigation.goBack();
          }
        }
      ]
    );
    setShowExitDialog(false);
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeColor = () => {
    if (timeRemaining <= 300) return '#F44336'; // Red for last 5 minutes
    if (timeRemaining <= 600) return '#FF9800'; // Orange for last 10 minutes
    return '#4CAF50'; // Green
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading test...</Text>
      </View>
    );
  }

  if (!currentQuestion) {
    return (
      <View style={styles.loadingContainer}>
        <Text>No questions available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <Surface style={styles.header}>
        <View style={styles.headerContent}>
          <IconButton
            icon="close"
            onPress={() => setShowExitDialog(true)}
          />
          <View style={styles.headerCenter}>
            <Text style={styles.testTitle}>{currentTest?.title}</Text>
            <Text style={[styles.timer, { color: getTimeColor() }]}>
              {formatTime(timeRemaining)}
            </Text>
          </View>
          <Button
            mode="contained"
            compact
            onPress={handleSubmitTest}
            disabled={isSubmitting}
            loading={isSubmitting}
          >
            Submit
          </Button>
        </View>
        
        <ProgressBar 
          progress={progress} 
          style={styles.progressBar}
          color="#2196F3"
        />
      </Surface>

      {/* Question Content */}
      <ScrollView style={styles.content}>
        <Card style={styles.questionCard}>
          <Card.Content>
            <View style={styles.questionHeader}>
              <Text style={styles.questionNumber}>
                Question {currentQuestionIndex + 1} of {questions.length}
              </Text>
              <Text style={styles.questionType}>
                {currentQuestion.type === 'single' ? 'Single Choice' : 'Multiple Choice'}
              </Text>
            </View>
            
            <Title style={styles.questionText}>
              {currentQuestion.question}
            </Title>

            <View style={styles.optionsContainer}>
              {currentQuestion.options.map((option, index) => (
                <Surface key={index} style={styles.optionCard}>
                  <View style={styles.optionContent}>
                    {currentQuestion.type === 'single' ? (
                      <RadioButton
                        value={index.toString()}
                        status={
                          selectedAnswers[currentQuestion.id]?.includes(index) 
                            ? 'checked' 
                            : 'unchecked'
                        }
                        onPress={() => handleAnswerSelect(index)}
                      />
                    ) : (
                      <Checkbox
                        status={
                          selectedAnswers[currentQuestion.id]?.includes(index) 
                            ? 'checked' 
                            : 'unchecked'
                        }
                        onPress={() => handleAnswerSelect(index)}
                      />
                    )}
                    <Text 
                      style={styles.optionText}
                      onPress={() => handleAnswerSelect(index)}
                    >
                      {option}
                    </Text>
                  </View>
                </Surface>
              ))}
            </View>
          </Card.Content>
        </Card>
      </ScrollView>

      {/* Navigation */}
      <Surface style={styles.navigation}>
        <Button
          mode="outlined"
          onPress={handlePreviousQuestion}
          disabled={currentQuestionIndex === 0}
        >
          Previous
        </Button>
        
        <Text style={styles.questionIndicator}>
          {currentQuestionIndex + 1} / {questions.length}
        </Text>
        
        <Button
          mode="contained"
          onPress={handleNextQuestion}
          disabled={currentQuestionIndex === questions.length - 1}
        >
          Next
        </Button>
      </Surface>

      {/* Exit Dialog */}
      <Portal>
        <Dialog visible={showExitDialog} onDismiss={() => setShowExitDialog(false)}>
          <Dialog.Title>Exit Test?</Dialog.Title>
          <Dialog.Content>
            <Paragraph>
              Your progress will be saved automatically. You can resume this test later.
            </Paragraph>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowExitDialog(false)}>Cancel</Button>
            <Button onPress={handleExitTest}>Exit</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 40,
    elevation: 4,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  testTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  timer: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 4,
  },
  progressBar: {
    height: 4,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  questionCard: {
    marginBottom: 16,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  questionNumber: {
    fontSize: 14,
    color: '#666',
    fontWeight: 'bold',
  },
  questionType: {
    fontSize: 12,
    color: '#2196F3',
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  questionText: {
    fontSize: 18,
    lineHeight: 26,
    marginBottom: 20,
  },
  optionsContainer: {
    gap: 12,
  },
  optionCard: {
    borderRadius: 8,
    elevation: 1,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  optionText: {
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
    lineHeight: 22,
  },
  navigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    elevation: 4,
  },
  questionIndicator: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#666',
  },
});

export default TestPlayerScreen;

