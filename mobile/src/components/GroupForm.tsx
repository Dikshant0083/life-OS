import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { addDays, localDate, parseLocalDate } from '@/theme/tokens';
import { Group } from '@/types/api';
import { DateField } from '@/components/DateField';
import { Sheet } from '@/components/Sheet';

interface Props {
  visible: boolean;
  trip: boolean;
  /** Set when editing */
  group?: Group;
  onClose: () => void;
  onSaved: (group: Group) => void;
}

/** Creates or edits a trip, or a plain group that splits costs. */
export function GroupForm({ visible, trip, group, onClose, onSaved }: Props) {
  const t = useTheme();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [start, setStart] = useState(localDate());
  const [end, setEnd] = useState(localDate());
  const [friend, setFriend] = useState('');
  const [friends, setFriends] = useState<string[]>([]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const typed = friend.trim(); // a name typed without tapping Add still counts
      return api.saveGroup(
        {
          name: name.trim(),
          destination: trip ? name.trim() : undefined,
          startDate: trip ? start : undefined,
          endDate: trip ? end : undefined,
          friends: typed ? [...friends, typed] : friends,
        },
        group?.id
      );
    },
    onSuccess: (saved) => {
      qc.setQueryData(['group', saved.id], saved);
      qc.invalidateQueries({ queryKey: ['groups'] });
      onSaved(saved);
    },
  });

  useEffect(() => {
    if (!visible) return;
    saveMutation.reset();
    setName(group?.name ?? '');
    setStart(group?.startDate ?? addDays(localDate(), 7));
    setEnd(group?.endDate ?? group?.startDate ?? addDays(localDate(), 9));
    setFriend('');
    setFriends([]);
  }, [visible]);

  const addFriend = () => {
    if (friend.trim()) setFriends([...friends, friend.trim()]);
    setFriend('');
  };
  const canSave = Boolean(name.trim()) && !saveMutation.isPending;
  const inputStyle = [ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }];

  return (
    <Sheet visible={visible} title={group ? 'Edit' : trip ? 'New trip' : 'New group'} onClose={onClose}>
      <TextInput
        value={name}
        onChangeText={setName}
        maxLength={80}
        accessibilityLabel={trip ? 'Destination' : 'Group name'}
        placeholder={trip ? 'Where to? Such as Manali' : 'Group name, such as Flatmates'}
        placeholderTextColor={t.textMuted}
        style={inputStyle}
      />
      {trip && (
        <>
          <Text style={[ui.label, { color: t.text }]}>Starts</Text>
          <DateField
            value={parseLocalDate(start)}
            onChange={(d) => {
              if (!d) return;
              const next = localDate(d);
              setStart(next);
              if (end < next) setEnd(next);
            }}
          />
          <Text style={[ui.label, { color: t.text }]}>Ends</Text>
          <DateField
            value={parseLocalDate(end)}
            onChange={(d) => {
              if (!d) return;
              const next = localDate(d);
              setEnd(next);
              if (start > next) setStart(next);
            }}
          />
        </>
      )}
      {!group && (
        <>
          <Text style={[ui.label, { color: t.text }]}>Friends</Text>
          {friends.length > 0 && (
            <View style={styles.friends}>
              {friends.map((f, i) => (
                <Pressable
                  key={`${f}-${i}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${f}`}
                  onPress={() => setFriends(friends.filter((_, j) => j !== i))}
                  style={[styles.friend, { backgroundColor: t.primarySoft }]}
                >
                  <Text style={[ui.label, { color: t.primary }]}>{f}</Text>
                  <Ionicons name="close" size={16} color={t.primary} />
                </Pressable>
              ))}
            </View>
          )}
          <View style={ui.row}>
            <TextInput
              value={friend}
              onChangeText={setFriend}
              onSubmitEditing={addFriend}
              submitBehavior="submit"
              maxLength={60}
              accessibilityLabel="Friend's name"
              placeholder="Friend's name"
              placeholderTextColor={t.textMuted}
              style={[inputStyle, { flex: 1 }]}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Add friend" onPress={addFriend} style={[ui.button, { backgroundColor: t.primarySoft }]}>
              <Text style={[ui.buttonText, { color: t.primary }]}>Add</Text>
            </Pressable>
          </View>
        </>
      )}
      {saveMutation.error && <Text style={[ui.label, { color: t.red }]}>{saveMutation.error.message}</Text>}
      <Pressable
        accessibilityRole="button"
        disabled={!canSave}
        onPress={() => saveMutation.mutate()}
        style={[ui.button, { backgroundColor: t.primary, opacity: canSave ? 1 : 0.45 }]}
      >
        <Text style={[ui.buttonText, { color: t.onPrimary }]}>
          {saveMutation.isPending ? 'Saving...' : group ? 'Save changes' : trip ? 'Create trip' : 'Create group'}
        </Text>
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  friends: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 44, borderRadius: 22 },
});
