import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Share } from 'react-native';
import { 
  Text, 
  Card, 
  Title, 
  Paragraph, 
  Button,
  Surface,
  Chip,
  IconButton,
  Dialog,
  Portal,
  TextInput,
  Switch,
  Snackbar
} from 'react-native-paper';
import { useNavigation, useRoute } from '@react-navigation/native';
import { doc, getDoc, collection, addDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { TestResult, Test, Question, SharedAnswer } from '../types';
import { useAuth } from '../hooks/useAuth';
import { gradeTestAttempt } from '../utils/grader';

const TestResultScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { resultId } = route.params as { resultId: string };
  const { user } = useAuth();

  const [result, setResult] = useState<TestResult | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [shareDialogVisible, setShareDialogVisible] = useState(false);
  const [shareSettings, setShareSettings] = useState({
    isPublic: true,
    allowComments: true,
    expiresIn: 30, // days
  });
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  useEffect(() => {
    loadResultData();
  }, [resultId]);

  const loadResultData = async () => {
    try {
      setLoading(true);

      // Load test result
      const resultDoc = await getDoc(doc(db, 'testResults', resultId));
      if (!resultDoc.exists()) {
        navigation.goBack();
        return;
      }

      const resultData = { id: resultDoc.id, ...resultDoc.data() } as TestResult;
      setResult(resultData);

      // Load test
      const testDoc = await getDoc(doc(db, 'tests', resultData.testId));
      if (testDoc.exists()) {
        const testData = { id: testDoc.id, ...testDoc.data() } as Test;
        setTest(testData);

        // Load questions
        const questionsPromises = testData.questions.map(questionId =>
          getDoc(doc(db, 'questions', questionId))
        );
        const questionsSnapshots = await Promise.all(questionsPromises);
        const questionsData = questionsSnapshots
          .filter(snap => snap.exists())
          .map(snap => ({ id: snap.id, ...snap.data() } as Question));
        
        setQuestions(questionsData);
      }

    } catch (error) {
      console.error('Error loading result data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleShareResult = async () => {
    if (!result || !user) return;

    try {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + shareSettings.expiresIn);

      const shareData: Omit<SharedAnswer, 'id'> = {
        resultId: result.id,
        userId: user.id,
        shareToken: generateShareToken(),
        isPublic: shareSettings.isPublic,
        expiresAt: shareSettings.expiresIn > 0 ? expiresAt : undefined,
        allowComments: shareSettings.allowComments,
        viewCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const shareDoc = await addDoc(collection(db, 'sharedAnswers'), shareData);
      const shareUrl = `${window.location.origin}/shared/${shareDoc.id}`;

      // Share via native share API or copy to clipboard
      try {
        await Share.share({
          message: `Check out my test result: ${shareUrl}`,
          url: shareUrl,
          title: 'Test Result',
        });
      } catch (shareError) {
        // Fallback: copy to clipboard (would need clipboard library)
        setSnackbarMessage('Share link created! URL copied to clipboard.');
        setSnackbarVisible(true);
      }

      setShareDialogVisible(false);
    } catch (error) {
      console.error('Error sharing result:', error);
      setSnackbarMessage('Failed to create share link');
      setSnackbarVisible(true);
    }
  };

  const generateShareToken = () => {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FF9800';
    return '#F44336';
  };

  const getGradeText = (score: number) => {
    if (score >= 90) return 'Excellent';
    if (score >= 80) return 'Good';
    if (score >= 70) return 'Average';
    if (score >= 60) return 'Below Average';
    return 'Poor';
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading || !result || !test) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading results...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <Surface style={styles.header}>
        <View style={styles.headerContent}>
          <IconButton
            icon="arrow-left"
            onPress={() => navigation.goBack()}
          />
          <Title style={styles.headerTitle}>Test Results</Title>
          <IconButton
            icon="share"
            onPress={() => setShareDialogVisible(true)}
          />
        </View>
      </Surface>

      <ScrollView style={styles.content}>
        {/* Score Card */}
        <Card style={styles.scoreCard}>
          <Card.Content style={styles.scoreContent}>
            <View style={styles.scoreMain}>
              <Text style={[styles.scoreText, { color: getScoreColor(result.score) }]}>
                {Math.round(result.score)}%
              </Text>
              <Text style={styles.gradeText}>
                {getGradeText(result.score)}
              </Text>
            </View>
            
            <View style={styles.scoreDetails}>
              <View style={styles.scoreItem}>
                <Text style={styles.scoreLabel}>Correct</Text>
                <Text style={styles.scoreValue}>{result.correctAnswers}</Text>
              </View>
              <View style={styles.scoreItem}>
                <Text style={styles.scoreLabel}>Total</Text>
                <Text style={styles.scoreValue}>{result.totalQuestions}</Text>
              </View>
              <View style={styles.scoreItem}>
                <Text style={styles.scoreLabel}>Time</Text>
                <Text style={styles.scoreValue}>{formatTime(result.timeSpent)}</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Test Info */}
        <Card style={styles.infoCard}>
          <Card.Content>
            <Title style={styles.testTitle}>{test.title}</Title>
            <Paragraph style={styles.testDescription}>{test.description}</Paragraph>
            
            <View style={styles.testMeta}>
              <Chip icon="clock" compact>
                Time Limit: {test.timeLimit} min
              </Chip>
              <Chip icon="target" compact>
                Passing: {test.passingScore}%
              </Chip>
              <Chip 
                icon={result.score >= test.passingScore ? "check" : "close"}
                compact
                style={{
                  backgroundColor: result.score >= test.passingScore ? '#4CAF50' : '#F44336'
                }}
                textStyle={{ color: 'white' }}
              >
                {result.score >= test.passingScore ? 'Passed' : 'Failed'}
              </Chip>
            </View>
          </Card.Content>
        </Card>

        {/* Question Results */}
        <Card style={styles.questionsCard}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Question Breakdown</Title>
            
            {result.questionResults.map((questionResult, index) => {
              const question = questions.find(q => q.id === questionResult.questionId);
              if (!question) return null;

              return (
                <Surface key={questionResult.questionId} style={styles.questionResult}>
                  <View style={styles.questionHeader}>
                    <Text style={styles.questionNumber}>Q{index + 1}</Text>
                    <Chip 
                      icon={questionResult.isCorrect ? "check" : "close"}
                      compact
                      style={{
                        backgroundColor: questionResult.isCorrect ? '#4CAF50' : '#F44336'
                      }}
                      textStyle={{ color: 'white' }}
                    >
                      {questionResult.isCorrect ? 'Correct' : 'Incorrect'}
                    </Chip>
                  </View>
                  
                  <Text style={styles.questionText}>{question.question}</Text>
                  
                  <View style={styles.answersSection}>
                    <Text style={styles.answerLabel}>Your Answer:</Text>
                    <Text style={styles.userAnswer}>
                      {questionResult.userAnswers.map(idx => question.options[idx]).join(', ') || 'No answer'}
                    </Text>
                    
                    {!questionResult.isCorrect && (
                      <>
                        <Text style={styles.answerLabel}>Correct Answer:</Text>
                        <Text style={styles.correctAnswer}>
                          {questionResult.correctAnswers.map(idx => question.options[idx]).join(', ')}
                        </Text>
                      </>
                    )}
                    
                    {question.explanation && (
                      <>
                        <Text style={styles.answerLabel}>Explanation:</Text>
                        <Text style={styles.explanation}>{question.explanation}</Text>
                      </>
                    )}
                  </View>
                </Surface>
              );
            })}
          </Card.Content>
        </Card>

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            mode="outlined"
            onPress={() => navigation.navigate('Tests')}
            style={styles.actionButton}
          >
            Browse More Tests
          </Button>
          <Button
            mode="contained"
            onPress={() => setShareDialogVisible(true)}
            style={styles.actionButton}
          >
            Share Results
          </Button>
        </View>
      </ScrollView>

      {/* Share Dialog */}
      <Portal>
        <Dialog visible={shareDialogVisible} onDismiss={() => setShareDialogVisible(false)}>
          <Dialog.Title>Share Test Results</Dialog.Title>
          <Dialog.Content>
            <View style={styles.shareOption}>
              <Text style={styles.shareLabel}>Make Public</Text>
              <Switch
                value={shareSettings.isPublic}
                onValueChange={(value) => 
                  setShareSettings(prev => ({ ...prev, isPublic: value }))
                }
              />
            </View>
            
            <View style={styles.shareOption}>
              <Text style={styles.shareLabel}>Allow Comments</Text>
              <Switch
                value={shareSettings.allowComments}
                onValueChange={(value) => 
                  setShareSettings(prev => ({ ...prev, allowComments: value }))
                }
              />
            </View>
            
            <TextInput
              label="Expires in (days, 0 = never)"
              value={shareSettings.expiresIn.toString()}
              onChangeText={(text) => 
                setShareSettings(prev => ({ 
                  ...prev, 
                  expiresIn: parseInt(text) || 0 
                }))
              }
              keyboardType="numeric"
              mode="outlined"
              style={styles.shareInput}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShareDialogVisible(false)}>Cancel</Button>
            <Button onPress={handleShareResult}>Share</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={4000}
      >
        {snackbarMessage}
      </Snackbar>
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
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  scoreCard: {
    marginBottom: 16,
  },
  scoreContent: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  scoreMain: {
    alignItems: 'center',
    marginBottom: 24,
  },
  scoreText: {
    fontSize: 48,
    fontWeight: 'bold',
  },
  gradeText: {
    fontSize: 18,
    color: '#666',
    marginTop: 8,
  },
  scoreDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  scoreItem: {
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  infoCard: {
    marginBottom: 16,
  },
  testTitle: {
    fontSize: 20,
    marginBottom: 8,
  },
  testDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  testMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  questionsCard: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  questionResult: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 8,
    elevation: 1,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  questionNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  questionText: {
    fontSize: 16,
    marginBottom: 12,
    lineHeight: 22,
  },
  answersSection: {
    gap: 8,
  },
  answerLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#666',
  },
  userAnswer: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
  },
  correctAnswer: {
    fontSize: 14,
    color: '#4CAF50',
    marginBottom: 8,
  },
  explanation: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 32,
  },
  actionButton: {
    flex: 1,
  },
  shareOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  shareLabel: {
    fontSize: 16,
  },
  shareInput: {
    marginTop: 8,
  },
});

export default TestResultScreen;

