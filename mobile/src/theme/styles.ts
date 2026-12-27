import { StyleSheet } from 'react-native';

/** Layout and type shared by the screens and forms. Colours come from useTheme(). */
export const ui = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 120, gap: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  h1: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  section: { fontSize: 17, fontWeight: '700', marginTop: 8 },
  label: { fontSize: 14, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 18 },
  figure: { fontVariant: ['tabular-nums'], fontWeight: '700' },
  input: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16 },
  button: { borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 10, paddingRight: 14, height: 44, borderRadius: 22 },
  hero: { borderRadius: 24, padding: 20, gap: 6 },
});
