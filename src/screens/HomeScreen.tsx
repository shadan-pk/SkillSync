import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { 
  Text, 
  Card, 
  Title, 
  Paragraph, 
  Button,
  FAB,
  Chip,
  Surface
} from 'react-native-paper';
import { useAuth } from '../hooks/useAuth';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import { Test, TestResult, Reminder } from '../types';

const HomeScreen = () => {
  const { user } = useAuth();
  const [recentTests, setRecentTests] = useState<Test[]>([]);
  const [recentResults, setRecentResults] = useState<TestResult[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Load recent tests
      const testsQuery = query(
        collection(db, 'tests'),
        where('isPublic', '==', true),
        orderBy('createdAt', 'desc'),
        limit(5)
      );
      const testsSnapshot = await getDocs(testsQuery);
      const tests = testsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Test));
      setRecentTests(tests);

      // Load recent results
      const resultsQuery = query(
        collection(db, 'testResults'),
        where('userId', '==', user.id),
        orderBy('createdAt', 'desc'),
        limit(3)
      );
      const resultsSnapshot = await getDocs(resultsQuery);
      const results = resultsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TestResult));
      setRecentResults(results);

      // Load upcoming reminders
      const remindersQuery = query(
        collection(db, 'reminders'),
        where('userId', '==', user.id),
        where('isActive', '==', true),
        where('scheduledAt', '>', new Date()),
        orderBy('scheduledAt', 'asc'),
        limit(3)
      );
      const remindersSnapshot = await getDocs(remindersQuery);
      const reminders = remindersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reminder));
      setUpcomingReminders(reminders);

    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [user]);

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FF9800';
    return '#F44336';
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadDashboardData} />
        }
      >
        {/* Welcome Section */}
        <Surface style={styles.welcomeCard}>
          <Title style={styles.welcomeTitle}>
            Welcome back, {user?.displayName || user?.email}!
          </Title>
          <Paragraph style={styles.welcomeSubtitle}>
            Ready to test your knowledge?
          </Paragraph>
        </Surface>

        {/* Quick Stats */}
        <View style={styles.statsContainer}>
          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <Text style={styles.statNumber}>{recentResults.length}</Text>
              <Text style={styles.statLabel}>Tests Taken</Text>
            </Card.Content>
          </Card>
          
          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <Text style={styles.statNumber}>
                {recentResults.length > 0 
                  ? Math.round(recentResults.reduce((sum, r) => sum + r.score, 0) / recentResults.length)
                  : 0}%
              </Text>
              <Text style={styles.statLabel}>Avg Score</Text>
            </Card.Content>
          </Card>
          
          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <Text style={styles.statNumber}>{upcomingReminders.length}</Text>
              <Text style={styles.statLabel}>Reminders</Text>
            </Card.Content>
          </Card>
        </View>

        {/* Recent Tests */}
        <View style={styles.section}>
          <Title style={styles.sectionTitle}>Available Tests</Title>
          {recentTests.map((test) => (
            <Card key={test.id} style={styles.testCard}>
              <Card.Content>
                <Title style={styles.testTitle}>{test.title}</Title>
                <Paragraph style={styles.testDescription}>{test.description}</Paragraph>
                <View style={styles.testMeta}>
                  <Chip icon="clock" compact>{test.timeLimit} min</Chip>
                  <Chip icon="help-circle" compact>{test.questions.length} questions</Chip>
                </View>
              </Card.Content>
              <Card.Actions>
                <Button mode="contained" compact>
                  Start Test
                </Button>
              </Card.Actions>
            </Card>
          ))}
        </View>

        {/* Recent Results */}
        {recentResults.length > 0 && (
          <View style={styles.section}>
            <Title style={styles.sectionTitle}>Recent Results</Title>
            {recentResults.map((result) => (
              <Card key={result.id} style={styles.resultCard}>
                <Card.Content>
                  <View style={styles.resultHeader}>
                    <Text style={styles.resultScore} 
                          color={getScoreColor(result.score)}>
                      {Math.round(result.score)}%
                    </Text>
                    <Text style={styles.resultDate}>
                      {formatDate(result.createdAt)}
                    </Text>
                  </View>
                  <Text style={styles.resultDetails}>
                    {result.correctAnswers}/{result.totalQuestions} correct
                  </Text>
                </Card.Content>
              </Card>
            ))}
          </View>
        )}

        {/* Upcoming Reminders */}
        {upcomingReminders.length > 0 && (
          <View style={styles.section}>
            <Title style={styles.sectionTitle}>Upcoming Reminders</Title>
            {upcomingReminders.map((reminder) => (
              <Card key={reminder.id} style={styles.reminderCard}>
                <Card.Content>
                  <Text style={styles.reminderTitle}>{reminder.title}</Text>
                  <Text style={styles.reminderTime}>
                    {formatDate(reminder.scheduledAt)}
                  </Text>
                  <Paragraph style={styles.reminderMessage}>
                    {reminder.message}
                  </Paragraph>
                </Card.Content>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>

      <FAB
        style={styles.fab}
        icon="plus"
        onPress={() => {
          // Navigate to create test or reminder
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  welcomeCard: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 12,
    elevation: 2,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: '#666',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    marginHorizontal: 4,
  },
  statContent: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  testCard: {
    marginBottom: 12,
  },
  testTitle: {
    fontSize: 18,
    marginBottom: 4,
  },
  testDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  testMeta: {
    flexDirection: 'row',
    gap: 8,
  },
  resultCard: {
    marginBottom: 8,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  resultScore: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  resultDate: {
    fontSize: 12,
    color: '#666',
  },
  resultDetails: {
    fontSize: 14,
    color: '#666',
  },
  reminderCard: {
    marginBottom: 8,
  },
  reminderTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  reminderTime: {
    fontSize: 12,
    color: '#2196F3',
    marginBottom: 4,
  },
  reminderMessage: {
    fontSize: 14,
    color: '#666',
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
  },
});

export default HomeScreen;

