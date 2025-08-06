import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { 
  Text, 
  Card, 
  Title, 
  Paragraph, 
  Button,
  Searchbar,
  Chip,
  FAB,
  Menu,
  Divider
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import { Test } from '../types';
import { useAuth } from '../hooks/useAuth';

const TestListScreen = () => {
  const navigation = useNavigation();
  const { user } = useAuth();
  const [tests, setTests] = useState<Test[]>([]);
  const [filteredTests, setFilteredTests] = useState<Test[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMenuVisible, setFilterMenuVisible] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'public' | 'mine'>('all');

  const loadTests = async () => {
    try {
      setLoading(true);
      
      let testsQuery;
      if (selectedFilter === 'mine' && user) {
        testsQuery = query(
          collection(db, 'tests'),
          where('createdBy', '==', user.id),
          orderBy('createdAt', 'desc')
        );
      } else if (selectedFilter === 'public') {
        testsQuery = query(
          collection(db, 'tests'),
          where('isPublic', '==', true),
          orderBy('createdAt', 'desc')
        );
      } else {
        // All tests (public + user's private tests)
        testsQuery = query(
          collection(db, 'tests'),
          orderBy('createdAt', 'desc')
        );
      }

      const snapshot = await getDocs(testsQuery);
      const testsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Test));

      setTests(testsData);
      setFilteredTests(testsData);
    } catch (error) {
      console.error('Error loading tests:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTests();
  }, [selectedFilter, user]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredTests(tests);
    } else {
      const filtered = tests.filter(test =>
        test.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        test.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredTests(filtered);
    }
  }, [searchQuery, tests]);

  const handleStartTest = (testId: string) => {
    navigation.navigate('TestPlayer', { testId });
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '#4CAF50';
      case 'medium': return '#FF9800';
      case 'hard': return '#F44336';
      default: return '#757575';
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Title style={styles.headerTitle}>Tests</Title>
        <Menu
          visible={filterMenuVisible}
          onDismiss={() => setFilterMenuVisible(false)}
          anchor={
            <Button
              mode="outlined"
              compact
              onPress={() => setFilterMenuVisible(true)}
            >
              {selectedFilter === 'all' ? 'All Tests' : 
               selectedFilter === 'public' ? 'Public Tests' : 'My Tests'}
            </Button>
          }
        >
          <Menu.Item
            onPress={() => {
              setSelectedFilter('all');
              setFilterMenuVisible(false);
            }}
            title="All Tests"
          />
          <Menu.Item
            onPress={() => {
              setSelectedFilter('public');
              setFilterMenuVisible(false);
            }}
            title="Public Tests"
          />
          <Menu.Item
            onPress={() => {
              setSelectedFilter('mine');
              setFilterMenuVisible(false);
            }}
            title="My Tests"
          />
        </Menu>
      </View>

      {/* Search */}
      <Searchbar
        placeholder="Search tests..."
        onChangeText={setSearchQuery}
        value={searchQuery}
        style={styles.searchbar}
      />

      {/* Tests List */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadTests} />
        }
      >
        {filteredTests.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              {loading ? 'Loading tests...' : 'No tests found'}
            </Text>
            {!loading && searchQuery === '' && (
              <Button
                mode="contained"
                onPress={() => {
                  // Navigate to create test screen
                }}
                style={styles.createButton}
              >
                Create Your First Test
              </Button>
            )}
          </View>
        ) : (
          filteredTests.map((test) => (
            <Card key={test.id} style={styles.testCard}>
              <Card.Content>
                <View style={styles.testHeader}>
                  <Title style={styles.testTitle}>{test.title}</Title>
                  {!test.isPublic && (
                    <Chip icon="lock" compact size="small">
                      Private
                    </Chip>
                  )}
                </View>
                
                <Paragraph style={styles.testDescription}>
                  {test.description}
                </Paragraph>

                <View style={styles.testMeta}>
                  <View style={styles.metaRow}>
                    <Chip icon="clock" compact size="small">
                      {test.timeLimit} min
                    </Chip>
                    <Chip icon="help-circle" compact size="small">
                      {test.questions.length} questions
                    </Chip>
                    <Chip 
                      compact 
                      size="small"
                      style={{ backgroundColor: getDifficultyColor('medium') }}
                      textStyle={{ color: 'white' }}
                    >
                      Mixed
                    </Chip>
                  </View>
                  
                  <Text style={styles.testDate}>
                    Created {formatDate(test.createdAt)}
                  </Text>
                </View>
              </Card.Content>
              
              <Card.Actions>
                <Button
                  mode="outlined"
                  compact
                  onPress={() => {
                    // Navigate to test details/preview
                  }}
                >
                  Preview
                </Button>
                <Button
                  mode="contained"
                  compact
                  onPress={() => handleStartTest(test.id)}
                >
                  Start Test
                </Button>
              </Card.Actions>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Create Test FAB */}
      <FAB
        style={styles.fab}
        icon="plus"
        label="Create Test"
        onPress={() => {
          // Navigate to create test screen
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 60, // Account for status bar
    backgroundColor: '#fff',
    elevation: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  searchbar: {
    margin: 16,
    marginBottom: 8,
  },
  scrollView: {
    flex: 1,
    padding: 16,
    paddingTop: 8,
  },
  testCard: {
    marginBottom: 12,
  },
  testHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  testTitle: {
    fontSize: 18,
    flex: 1,
    marginRight: 8,
  },
  testDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
    lineHeight: 20,
  },
  testMeta: {
    marginTop: 8,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  testDate: {
    fontSize: 12,
    color: '#999',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
    textAlign: 'center',
  },
  createButton: {
    marginTop: 16,
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
  },
});

export default TestListScreen;

