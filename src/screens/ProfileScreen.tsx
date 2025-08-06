import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { 
  Text, 
  Card, 
  Title, 
  Paragraph, 
  Button,
  Avatar,
  List,
  Divider,
  Surface,
  Switch,
  Dialog,
  Portal,
  TextInput
} from 'react-native-paper';
import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../hooks/useAuth';
import { TestResult } from '../types';

const ProfileScreen = () => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState({
    totalTests: 0,
    averageScore: 0,
    bestScore: 0,
    totalTime: 0,
  });
  const [settings, setSettings] = useState({
    notifications: true,
    emailUpdates: false,
    publicProfile: false,
  });
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [editedProfile, setEditedProfile] = useState({
    displayName: user?.displayName || '',
    email: user?.email || '',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserStats();
  }, [user]);

  const loadUserStats = async () => {
    if (!user) return;

    try {
      setLoading(true);
      
      // Load test results
      const resultsQuery = query(
        collection(db, 'testResults'),
        where('userId', '==', user.id)
      );
      
      const resultsSnapshot = await getDocs(resultsQuery);
      const results = resultsSnapshot.docs.map(doc => doc.data() as TestResult);

      if (results.length > 0) {
        const totalTests = results.length;
        const averageScore = results.reduce((sum, result) => sum + result.score, 0) / totalTests;
        const bestScore = Math.max(...results.map(result => result.score));
        const totalTime = results.reduce((sum, result) => sum + result.timeSpent, 0);

        setStats({
          totalTests,
          averageScore: Math.round(averageScore * 100) / 100,
          bestScore: Math.round(bestScore * 100) / 100,
          totalTime,
        });
      }
    } catch (error) {
      console.error('Error loading user stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!user) return;

    try {
      await updateDoc(doc(db, 'users', user.id), {
        displayName: editedProfile.displayName,
        updatedAt: new Date(),
      });

      setEditProfileVisible(false);
      // Note: In a real app, you'd update the auth context here
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', 'Failed to update profile');
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: logout,
        }
      ]
    );
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (!user) return null;

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Profile Header */}
        <Surface style={styles.profileHeader}>
          <Avatar.Text 
            size={80} 
            label={getInitials(user.displayName || user.email)} 
            style={styles.avatar}
          />
          <Title style={styles.userName}>
            {user.displayName || user.email}
          </Title>
          <Paragraph style={styles.userEmail}>
            {user.email}
          </Paragraph>
          <Button
            mode="outlined"
            onPress={() => setEditProfileVisible(true)}
            style={styles.editButton}
          >
            Edit Profile
          </Button>
        </Surface>

        {/* Stats */}
        <Card style={styles.statsCard}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Statistics</Title>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{stats.totalTests}</Text>
                <Text style={styles.statLabel}>Tests Taken</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{stats.averageScore}%</Text>
                <Text style={styles.statLabel}>Average Score</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{stats.bestScore}%</Text>
                <Text style={styles.statLabel}>Best Score</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{formatTime(stats.totalTime)}</Text>
                <Text style={styles.statLabel}>Total Time</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Settings */}
        <Card style={styles.settingsCard}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Settings</Title>
            
            <List.Item
              title="Push Notifications"
              description="Receive reminder notifications"
              right={() => (
                <Switch
                  value={settings.notifications}
                  onValueChange={(value) => 
                    setSettings(prev => ({ ...prev, notifications: value }))
                  }
                />
              )}
            />
            
            <Divider />
            
            <List.Item
              title="Email Updates"
              description="Receive updates via email"
              right={() => (
                <Switch
                  value={settings.emailUpdates}
                  onValueChange={(value) => 
                    setSettings(prev => ({ ...prev, emailUpdates: value }))
                  }
                />
              )}
            />
            
            <Divider />
            
            <List.Item
              title="Public Profile"
              description="Allow others to see your profile"
              right={() => (
                <Switch
                  value={settings.publicProfile}
                  onValueChange={(value) => 
                    setSettings(prev => ({ ...prev, publicProfile: value }))
                  }
                />
              )}
            />
          </Card.Content>
        </Card>

        {/* Actions */}
        <Card style={styles.actionsCard}>
          <Card.Content>
            <Title style={styles.sectionTitle}>Account</Title>
            
            <List.Item
              title="Test History"
              description="View all your test results"
              left={(props) => <List.Icon {...props} icon="history" />}
              onPress={() => {
                // Navigate to test history
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Shared Results"
              description="Manage your shared test results"
              left={(props) => <List.Icon {...props} icon="share" />}
              onPress={() => {
                // Navigate to shared results
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Export Data"
              description="Download your data"
              left={(props) => <List.Icon {...props} icon="download" />}
              onPress={() => {
                // Export user data
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Help & Support"
              description="Get help or contact support"
              left={(props) => <List.Icon {...props} icon="help-circle" />}
              onPress={() => {
                // Navigate to help
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Privacy Policy"
              description="Read our privacy policy"
              left={(props) => <List.Icon {...props} icon="shield-account" />}
              onPress={() => {
                // Navigate to privacy policy
              }}
            />
          </Card.Content>
        </Card>

        {/* Sign Out */}
        <View style={styles.signOutContainer}>
          <Button
            mode="outlined"
            onPress={handleLogout}
            style={styles.signOutButton}
            textColor="#F44336"
          >
            Sign Out
          </Button>
        </View>
      </ScrollView>

      {/* Edit Profile Dialog */}
      <Portal>
        <Dialog visible={editProfileVisible} onDismiss={() => setEditProfileVisible(false)}>
          <Dialog.Title>Edit Profile</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Display Name"
              value={editedProfile.displayName}
              onChangeText={(text) => 
                setEditedProfile(prev => ({ ...prev, displayName: text }))
              }
              mode="outlined"
              style={styles.input}
            />
            
            <TextInput
              label="Email"
              value={editedProfile.email}
              editable={false}
              mode="outlined"
              style={styles.input}
              right={<TextInput.Icon icon="lock" />}
            />
            
            <Paragraph style={styles.emailNote}>
              Email cannot be changed. Contact support if you need to update your email.
            </Paragraph>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditProfileVisible(false)}>Cancel</Button>
            <Button onPress={handleUpdateProfile}>Save</Button>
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
  scrollView: {
    flex: 1,
  },
  profileHeader: {
    alignItems: 'center',
    padding: 32,
    paddingTop: 60,
    marginBottom: 16,
    elevation: 2,
  },
  avatar: {
    marginBottom: 16,
    backgroundColor: '#2196F3',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  editButton: {
    marginTop: 8,
  },
  statsCard: {
    margin: 16,
    marginBottom: 8,
  },
  settingsCard: {
    margin: 16,
    marginTop: 8,
    marginBottom: 8,
  },
  actionsCard: {
    margin: 16,
    marginTop: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statItem: {
    width: '48%',
    alignItems: 'center',
    marginBottom: 16,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  signOutContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  signOutButton: {
    borderColor: '#F44336',
  },
  input: {
    marginBottom: 16,
  },
  emailNote: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
});

export default ProfileScreen;

