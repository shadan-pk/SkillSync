import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Alert } from 'react-native';
import { 
  Text, 
  Card, 
  Title, 
  Paragraph, 
  Button,
  FAB,
  IconButton,
  Chip,
  Dialog,
  Portal,
  TextInput,
  Switch,
  Menu,
  Divider
} from 'react-native-paper';
import { collection, query, where, orderBy, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { Reminder } from '../types';
import { useAuth } from '../hooks/useAuth';
import * as Notifications from 'expo-notifications';

// Configure notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const RemindersScreen = () => {
  const { user } = useAuth();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogVisible, setCreateDialogVisible] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [newReminder, setNewReminder] = useState({
    title: '',
    message: '',
    scheduledAt: new Date(),
    isRecurring: false,
    recurringPattern: 'daily' as 'daily' | 'weekly' | 'monthly',
  });

  useEffect(() => {
    loadReminders();
    requestNotificationPermissions();
  }, [user]);

  const requestNotificationPermissions = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Notification Permission',
        'Please enable notifications to receive reminders.'
      );
    }
  };

  const loadReminders = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const remindersQuery = query(
        collection(db, 'reminders'),
        where('userId', '==', user.id),
        orderBy('scheduledAt', 'asc')
      );
      
      const snapshot = await getDocs(remindersQuery);
      const remindersData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        scheduledAt: doc.data().scheduledAt.toDate(),
        createdAt: doc.data().createdAt.toDate(),
        updatedAt: doc.data().updatedAt.toDate(),
      } as Reminder));

      setReminders(remindersData);
    } catch (error) {
      console.error('Error loading reminders:', error);
    } finally {
      setLoading(false);
    }
  };

  const scheduleLocalNotification = async (reminder: Reminder) => {
    try {
      const trigger = reminder.scheduledAt;
      
      await Notifications.scheduleNotificationAsync({
        content: {
          title: reminder.title,
          body: reminder.message,
          data: { reminderId: reminder.id },
        },
        trigger,
      });

      // Schedule recurring notifications if needed
      if (reminder.isRecurring && reminder.recurringPattern) {
        const interval = getRecurringInterval(reminder.recurringPattern);
        if (interval) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: reminder.title,
              body: reminder.message,
              data: { reminderId: reminder.id },
            },
            trigger: {
              repeats: true,
              ...interval,
            },
          });
        }
      }
    } catch (error) {
      console.error('Error scheduling notification:', error);
    }
  };

  const getRecurringInterval = (pattern: string) => {
    switch (pattern) {
      case 'daily':
        return { hour: new Date().getHours(), minute: new Date().getMinutes() };
      case 'weekly':
        return { 
          weekday: new Date().getDay() + 1, 
          hour: new Date().getHours(), 
          minute: new Date().getMinutes() 
        };
      case 'monthly':
        return { 
          day: new Date().getDate(), 
          hour: new Date().getHours(), 
          minute: new Date().getMinutes() 
        };
      default:
        return null;
    }
  };

  const handleCreateReminder = async () => {
    if (!user || !newReminder.title.trim()) return;

    try {
      const reminderData: Omit<Reminder, 'id'> = {
        userId: user.id,
        title: newReminder.title.trim(),
        message: newReminder.message.trim(),
        scheduledAt: newReminder.scheduledAt,
        isRecurring: newReminder.isRecurring,
        recurringPattern: newReminder.isRecurring ? newReminder.recurringPattern : undefined,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const docRef = await addDoc(collection(db, 'reminders'), reminderData);
      const createdReminder = { id: docRef.id, ...reminderData };

      // Schedule local notification
      await scheduleLocalNotification(createdReminder);

      setReminders(prev => [...prev, createdReminder]);
      setCreateDialogVisible(false);
      resetNewReminder();
    } catch (error) {
      console.error('Error creating reminder:', error);
      Alert.alert('Error', 'Failed to create reminder');
    }
  };

  const handleToggleReminder = async (reminder: Reminder) => {
    try {
      const updatedReminder = { ...reminder, isActive: !reminder.isActive };
      await updateDoc(doc(db, 'reminders', reminder.id), {
        isActive: updatedReminder.isActive,
        updatedAt: new Date(),
      });

      setReminders(prev => 
        prev.map(r => r.id === reminder.id ? updatedReminder : r)
      );

      if (updatedReminder.isActive) {
        await scheduleLocalNotification(updatedReminder);
      } else {
        // Cancel notification (would need to track notification IDs)
        await Notifications.cancelAllScheduledNotificationsAsync();
        // Re-schedule all active reminders
        const activeReminders = reminders.filter(r => r.isActive && r.id !== reminder.id);
        for (const activeReminder of activeReminders) {
          await scheduleLocalNotification(activeReminder);
        }
      }
    } catch (error) {
      console.error('Error toggling reminder:', error);
    }
  };

  const handleDeleteReminder = async (reminderId: string) => {
    Alert.alert(
      'Delete Reminder',
      'Are you sure you want to delete this reminder?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'reminders', reminderId));
              setReminders(prev => prev.filter(r => r.id !== reminderId));
              
              // Cancel and reschedule notifications
              await Notifications.cancelAllScheduledNotificationsAsync();
              const activeReminders = reminders.filter(r => r.isActive && r.id !== reminderId);
              for (const reminder of activeReminders) {
                await scheduleLocalNotification(reminder);
              }
            } catch (error) {
              console.error('Error deleting reminder:', error);
            }
          }
        }
      ]
    );
  };

  const resetNewReminder = () => {
    setNewReminder({
      title: '',
      message: '',
      scheduledAt: new Date(),
      isRecurring: false,
      recurringPattern: 'daily',
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isOverdue = (date: Date) => {
    return date < new Date();
  };

  const upcomingReminders = reminders.filter(r => r.isActive && !isOverdue(r.scheduledAt));
  const overdueReminders = reminders.filter(r => r.isActive && isOverdue(r.scheduledAt));
  const inactiveReminders = reminders.filter(r => !r.isActive);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Title style={styles.headerTitle}>Reminders</Title>
        <Button
          mode="outlined"
          compact
          onPress={() => setCreateDialogVisible(true)}
        >
          Add Reminder
        </Button>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadReminders} />
        }
      >
        {/* Overdue Reminders */}
        {overdueReminders.length > 0 && (
          <View style={styles.section}>
            <Title style={[styles.sectionTitle, { color: '#F44336' }]}>
              Overdue ({overdueReminders.length})
            </Title>
            {overdueReminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                onToggle={handleToggleReminder}
                onDelete={handleDeleteReminder}
                isOverdue={true}
              />
            ))}
          </View>
        )}

        {/* Upcoming Reminders */}
        {upcomingReminders.length > 0 && (
          <View style={styles.section}>
            <Title style={styles.sectionTitle}>
              Upcoming ({upcomingReminders.length})
            </Title>
            {upcomingReminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                onToggle={handleToggleReminder}
                onDelete={handleDeleteReminder}
                isOverdue={false}
              />
            ))}
          </View>
        )}

        {/* Inactive Reminders */}
        {inactiveReminders.length > 0 && (
          <View style={styles.section}>
            <Title style={[styles.sectionTitle, { color: '#757575' }]}>
              Inactive ({inactiveReminders.length})
            </Title>
            {inactiveReminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                onToggle={handleToggleReminder}
                onDelete={handleDeleteReminder}
                isOverdue={false}
              />
            ))}
          </View>
        )}

        {/* Empty State */}
        {reminders.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No reminders yet</Text>
            <Button
              mode="contained"
              onPress={() => setCreateDialogVisible(true)}
              style={styles.createButton}
            >
              Create Your First Reminder
            </Button>
          </View>
        )}
      </ScrollView>

      {/* Create Reminder FAB */}
      <FAB
        style={styles.fab}
        icon="plus"
        onPress={() => setCreateDialogVisible(true)}
      />

      {/* Create/Edit Dialog */}
      <Portal>
        <Dialog 
          visible={createDialogVisible} 
          onDismiss={() => {
            setCreateDialogVisible(false);
            resetNewReminder();
          }}
        >
          <Dialog.Title>Create Reminder</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Title"
              value={newReminder.title}
              onChangeText={(text) => setNewReminder(prev => ({ ...prev, title: text }))}
              mode="outlined"
              style={styles.input}
            />
            
            <TextInput
              label="Message"
              value={newReminder.message}
              onChangeText={(text) => setNewReminder(prev => ({ ...prev, message: text }))}
              mode="outlined"
              multiline
              numberOfLines={3}
              style={styles.input}
            />

            <View style={styles.switchRow}>
              <Text>Recurring</Text>
              <Switch
                value={newReminder.isRecurring}
                onValueChange={(value) => 
                  setNewReminder(prev => ({ ...prev, isRecurring: value }))
                }
              />
            </View>

            {newReminder.isRecurring && (
              <View style={styles.recurringOptions}>
                {['daily', 'weekly', 'monthly'].map((pattern) => (
                  <Chip
                    key={pattern}
                    selected={newReminder.recurringPattern === pattern}
                    onPress={() => 
                      setNewReminder(prev => ({ 
                        ...prev, 
                        recurringPattern: pattern as 'daily' | 'weekly' | 'monthly' 
                      }))
                    }
                    style={styles.patternChip}
                  >
                    {pattern.charAt(0).toUpperCase() + pattern.slice(1)}
                  </Chip>
                ))}
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => {
              setCreateDialogVisible(false);
              resetNewReminder();
            }}>
              Cancel
            </Button>
            <Button onPress={handleCreateReminder}>Create</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

interface ReminderCardProps {
  reminder: Reminder;
  onToggle: (reminder: Reminder) => void;
  onDelete: (reminderId: string) => void;
  isOverdue: boolean;
}

const ReminderCard: React.FC<ReminderCardProps> = ({ 
  reminder, 
  onToggle, 
  onDelete, 
  isOverdue 
}) => {
  const [menuVisible, setMenuVisible] = useState(false);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <Card style={[
      styles.reminderCard,
      isOverdue && styles.overdueCard,
      !reminder.isActive && styles.inactiveCard
    ]}>
      <Card.Content>
        <View style={styles.reminderHeader}>
          <View style={styles.reminderInfo}>
            <Title style={styles.reminderTitle}>{reminder.title}</Title>
            <Text style={[
              styles.reminderDate,
              isOverdue && styles.overdueText
            ]}>
              {formatDate(reminder.scheduledAt)}
            </Text>
          </View>
          
          <Menu
            visible={menuVisible}
            onDismiss={() => setMenuVisible(false)}
            anchor={
              <IconButton
                icon="dots-vertical"
                onPress={() => setMenuVisible(true)}
              />
            }
          >
            <Menu.Item
              onPress={() => {
                onToggle(reminder);
                setMenuVisible(false);
              }}
              title={reminder.isActive ? 'Disable' : 'Enable'}
            />
            <Divider />
            <Menu.Item
              onPress={() => {
                onDelete(reminder.id);
                setMenuVisible(false);
              }}
              title="Delete"
            />
          </Menu>
        </View>

        {reminder.message && (
          <Paragraph style={styles.reminderMessage}>
            {reminder.message}
          </Paragraph>
        )}

        <View style={styles.reminderMeta}>
          {reminder.isRecurring && (
            <Chip icon="repeat" compact size="small">
              {reminder.recurringPattern}
            </Chip>
          )}
          <Chip 
            icon={reminder.isActive ? "bell" : "bell-off"} 
            compact 
            size="small"
            style={{
              backgroundColor: reminder.isActive ? '#E8F5E8' : '#F5F5F5'
            }}
          >
            {reminder.isActive ? 'Active' : 'Inactive'}
          </Chip>
        </View>
      </Card.Content>
    </Card>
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
    paddingTop: 60,
    backgroundColor: '#fff',
    elevation: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  reminderCard: {
    marginBottom: 12,
  },
  overdueCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#F44336',
  },
  inactiveCard: {
    opacity: 0.6,
  },
  reminderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  reminderInfo: {
    flex: 1,
  },
  reminderTitle: {
    fontSize: 16,
    marginBottom: 4,
  },
  reminderDate: {
    fontSize: 14,
    color: '#666',
  },
  overdueText: {
    color: '#F44336',
    fontWeight: 'bold',
  },
  reminderMessage: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    marginBottom: 12,
  },
  reminderMeta: {
    flexDirection: 'row',
    gap: 8,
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
  input: {
    marginBottom: 16,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  recurringOptions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  patternChip: {
    marginRight: 8,
  },
});

export default RemindersScreen;

