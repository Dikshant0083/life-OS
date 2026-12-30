import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { allow } from '@/services/permissions';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { dayLabel, localDate } from '@/theme/tokens';

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, base64: true };

/** Photos of a bill, receipt or document, kept with the bill. */
export function BillPhotos({ billId }: { billId: string }) {
  const t = useTheme();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: files = [], error } = useQuery({ queryKey: ['bill-files', billId], queryFn: () => api.getBillFiles(billId) });
  const photo = useQuery({
    queryKey: ['bill-file', openId],
    queryFn: () => api.getBillFile(billId, openId!),
    enabled: Boolean(openId),
    staleTime: Infinity,
  });

  const changed = () => qc.invalidateQueries({ queryKey: ['bill-files', billId] });

  const addMutation = useMutation({
    mutationFn: async (source: 'camera' | 'library') => {
      if (source === 'camera' && !(await allow(ImagePicker.getCameraPermissionsAsync, ImagePicker.requestCameraPermissionsAsync))) {
        throw new Error('Allow camera access in your phone settings to take a photo.');
      }
      const picked = await (source === 'camera' ? ImagePicker.launchCameraAsync(OPTIONS) : ImagePicker.launchImageLibraryAsync(OPTIONS));
      const asset = picked.assets?.[0];
      if (!asset?.base64) return;
      await api.addBillFile(billId, { contentType: asset.mimeType ?? 'image/jpeg', base64: asset.base64 });
    },
    onSuccess: changed,
    onError: (e) => Alert.alert('Could not add the photo', e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteBillFile(billId, id),
    onSuccess: () => {
      setOpenId(null);
      changed();
    },
    onError: (e) => Alert.alert('Could not delete the photo', e.message),
  });

  const add = (source: 'camera' | 'library', icon: 'camera-outline' | 'image-outline', label: string) => (
    <Pressable
      accessibilityRole="button"
      disabled={addMutation.isPending}
      onPress={() => addMutation.mutate(source)}
      style={[styles.add, { backgroundColor: t.surfaceElevated }]}
    >
      <Ionicons name={icon} size={20} color={t.primary} />
      <Text style={[ui.label, { color: t.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ gap: 10 }}>
      <Text style={[ui.section, { color: t.text }]}>Photos and documents</Text>
      {error && <Text style={[ui.body, { color: t.textMuted }]}>{error.message}</Text>}
      {files.map((f, i) => (
        <View key={f.id} style={{ gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: openId === f.id }}
            onPress={() => setOpenId(openId === f.id ? null : f.id)}
            style={[ui.row, { minHeight: 44 }]}
          >
            <Text style={[ui.body, { color: t.text }]}>
              Photo {i + 1}, {dayLabel(localDate(new Date(f.createdAt)))}
            </Text>
            <Ionicons name={openId === f.id ? 'chevron-up' : 'chevron-down'} size={20} color={t.textMuted} />
          </Pressable>
          {openId === f.id && (
            <>
              {photo.data ? (
                <Image
                  accessibilityLabel={`Photo ${i + 1} of this bill`}
                  source={{ uri: `data:${photo.data.contentType};base64,${photo.data.base64}` }}
                  resizeMode="contain"
                  style={[styles.image, { backgroundColor: t.surfaceElevated }]}
                />
              ) : photo.error ? (
                <Text style={[ui.label, { color: t.red }]}>{photo.error.message}</Text>
              ) : (
                <ActivityIndicator color={t.primary} />
              )}
              <Pressable accessibilityRole="button" onPress={() => deleteMutation.mutate(f.id)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={[ui.label, { color: t.red }]}>Delete photo</Text>
              </Pressable>
            </>
          )}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {add('camera', 'camera-outline', 'Take photo')}
        {add('library', 'image-outline', 'Choose photo')}
      </View>
      {addMutation.isPending && <ActivityIndicator color={t.primary} />}
    </View>
  );
}

const styles = StyleSheet.create({
  add: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 14 },
  image: { width: '100%', height: 360, borderRadius: 14 },
});
