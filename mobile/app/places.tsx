import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { device } from '../modules/lifeos-device';
import { addPlace, askForLocation, deletePlace, findPlace, getPlaces, here, PlaceReminder, setPlaceOn } from '@/services/places';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { Segmented } from '@/components/Choices';
import { NeedsAndroidApp } from '@/components/NeedsAndroidApp';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';

type Spot = { latitude: number; longitude: number; label: string };

export default function PlacesScreen() {
  const t = useTheme();
  const [places, setPlaces] = useState<PlaceReminder[]>(getPlaces);
  const [formOpen, setFormOpen] = useState(false);
  const [text, setText] = useState('');
  const [when, setWhen] = useState<PlaceReminder['when']>('ARRIVE');
  const [query, setQuery] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);

  useEffect(() => {
    // A reminder may have gone off while the app was in the background
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setPlaces(getPlaces()));
    return () => sub.remove();
  }, []);

  const change = useMutation({
    mutationFn: (work: () => Promise<void>) => work(),
    onSettled: () => setPlaces(getPlaces()),
  });
  const pick = useMutation({
    mutationFn: async (address?: string): Promise<Spot> => {
      if (!address) return { ...(await here()), label: 'Where I was when I added this' };
      const found = await findPlace(address);
      if (!found) throw new Error('Could not find that place. Add the area or city.');
      return found;
    },
    onSuccess: setSpot,
  });

  const openForm = async () => {
    setFormOpen(false); // so that every tap opens it again
    const allowed = await askForLocation().catch(() => false);
    if (!allowed) {
      Alert.alert('Location is needed', 'To remind you when the app is closed, set Location to "Allow all the time" for LifeOS.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    change.reset();
    pick.reset();
    setText('');
    setQuery('');
    setSpot(null);
    setFormOpen(true);
  };

  const input = [ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }];
  const error = pick.error ?? change.error;
  const canSave = Boolean(text.trim() && spot) && !change.isPending;

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <ScrollView contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]}>
        <ScreenHeader title="Places">
          {device && (
            <Pressable accessibilityRole="button" onPress={openForm} style={[ui.addButton, { backgroundColor: t.primary }]}>
              <Ionicons name="add" size={20} color={t.onPrimary} />
              <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15 }}>Add</Text>
            </Pressable>
          )}
        </ScreenHeader>
        {!device && <NeedsAndroidApp />}
        {!formOpen && change.error && <Text style={[ui.label, { color: t.red }]}>{change.error.message}</Text>}
        {device && places.length === 0 && (
          <SurfaceCard style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
            <Ionicons name="location-outline" size={34} color={t.primary} />
            <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>Remind me at a place</Text>
            <Text style={[ui.body, { color: t.textMuted, textAlign: 'center' }]}>Such as "Buy milk" when you reach the market.</Text>
          </SurfaceCard>
        )}
        {places.map((p) => (
          <SurfaceCard key={p.id} style={styles.place}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{p.text}</Text>
              <Text style={[ui.small, { color: t.textMuted }]}>
                {p.when === 'ARRIVE' ? 'When I reach' : 'When I leave'}: {p.place}
              </Text>
            </View>
            <Switch
              accessibilityLabel={`Remind: ${p.text}`}
              disabled={change.isPending}
              value={p.on}
              onValueChange={(on) => change.mutate(() => setPlaceOn(p.id, on))}
              trackColor={{ true: t.primary, false: t.border }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete ${p.text}`}
              onPress={() => change.mutate(() => deletePlace(p.id))}
              style={styles.delete}
            >
              <Ionicons name="trash-outline" size={20} color={t.textMuted} />
            </Pressable>
          </SurfaceCard>
        ))}
        {places.length > 0 && (
          <Text style={[ui.small, { color: t.textMuted, textAlign: 'center' }]}>
            Each one reminds you once, then turns off. Android can take a few minutes to notice that you arrived.
          </Text>
        )}
      </ScrollView>

      <Sheet visible={formOpen} title="Remind me at a place" onClose={() => setFormOpen(false)}>
        <TextInput
          value={text}
          onChangeText={setText}
          maxLength={120}
          accessibilityLabel="Reminder"
          placeholder="What to remember, such as buy milk"
          placeholderTextColor={t.textMuted}
          style={input}
        />
        <Segmented options={['ARRIVE', 'LEAVE'] as const} value={when} onChange={setWhen} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => query.trim() && pick.mutate(query.trim())}
          returnKeyType="search"
          accessibilityLabel="Place"
          placeholder="Search a place, such as Select Citywalk Delhi"
          placeholderTextColor={t.textMuted}
          style={input}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            disabled={!query.trim() || pick.isPending}
            onPress={() => pick.mutate(query.trim())}
            style={[ui.button, { flex: 1, backgroundColor: t.primarySoft, opacity: query.trim() ? 1 : 0.45 }]}
          >
            <Text style={[ui.buttonText, { color: t.primary }]}>Search</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={pick.isPending}
            onPress={() => pick.mutate(undefined)}
            style={[ui.button, { flex: 1, backgroundColor: t.primarySoft }]}
          >
            <Text style={[ui.buttonText, { color: t.primary }]}>I am here now</Text>
          </Pressable>
        </View>
        {pick.isPending && <ActivityIndicator color={t.primary} />}
        {spot && <Text style={[ui.body, { color: t.text }]}>{spot.label}</Text>}
        {error && <Text style={[ui.label, { color: t.red }]}>{error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={() =>
            change.mutate(
              async () => {
                const inside = await addPlace({
                  text: text.trim(),
                  when,
                  place: query.trim() || spot!.label,
                  latitude: spot!.latitude,
                  longitude: spot!.longitude,
                });
                if (inside && when === 'ARRIVE') {
                  Alert.alert('You are already here', 'Saved. It will remind you the next time you arrive, after you have been away.');
                }
              },
              { onSuccess: () => setFormOpen(false) },
            )
          }
          style={[ui.button, { backgroundColor: t.primary, opacity: canSave ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>{change.isPending ? 'Saving...' : 'Save reminder'}</Text>
        </Pressable>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  place: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  delete: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
});
