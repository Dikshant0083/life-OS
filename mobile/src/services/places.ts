import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { device } from '../../modules/lifeos-device';
import { showNow } from '@/services/notifications';

const TASK = 'lifeos-places';
const USER = 'user';
const RADIUS = 150; // metres; smaller circles are unreliable on phones

export interface PlaceReminder {
  id: string;
  text: string;
  place: string;
  when: 'ARRIVE' | 'LEAVE';
  latitude: number;
  longitude: number;
  on: boolean;
  /** Android reports the current side again each time the places are registered; only a change counts */
  inside: boolean;
}

const key = () => `places:${device?.getString(USER)}`;
export const getPlaces = (): PlaceReminder[] => JSON.parse(device?.getString(key()) ?? '[]');
const write = (places: PlaceReminder[]) => device?.setString(key(), JSON.stringify(places));

async function register(): Promise<void> {
  const active = getPlaces().filter((p) => p.on);
  if (active.length > 0) {
    await Location.startGeofencingAsync(
      TASK,
      active.map((p) => ({ identifier: p.id, latitude: p.latitude, longitude: p.longitude, radius: RADIUS })),
    );
  } else if (await Location.hasStartedGeofencingAsync(TASK)) {
    await Location.stopGeofencingAsync(TASK);
  }
}

// Runs even when the app is closed, so it must be defined as soon as the app's code loads: see index.js
if (device) {
  TaskManager.defineTask<{ eventType: Location.GeofencingEventType; region: Location.LocationRegion }>(TASK, async ({ data, error }) => {
    if (error) return;
    const inside = data.eventType === Location.GeofencingEventType.Enter;
    const places = getPlaces();
    const place = places.find((p) => p.id === data.region.identifier);
    if (!place?.on || place.inside === inside) return;
    place.inside = inside;
    const due = (place.when === 'ARRIVE') === inside;
    if (due) place.on = false; // reminds once
    write(places);
    if (!due) return;
    await showNow(place.text, inside ? `You are at ${place.place}` : `You left ${place.place}`);
    await register();
  });
}

/** Watches this account's places; undefined stops watching after signing out. */
export async function watchPlacesOf(userId: string | undefined): Promise<void> {
  if (!device) return;
  device.setString(USER, userId ?? null);
  if (!(await Location.getBackgroundPermissionsAsync()).granted) return; // without it Android runs no places anyway
  await register();
}

export async function askForLocation(): Promise<boolean> {
  if (!(await Location.requestForegroundPermissionsAsync()).granted) return false;
  return (await Location.requestBackgroundPermissionsAsync()).granted;
}

export async function here(): Promise<Location.LocationObjectCoords> {
  const recent = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 50 });
  if (recent) return recent.coords;
  try {
    return (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })).coords;
  } catch {
    // Indoors the phone may not get a new position; one from the last minutes is still good enough
    const older = await Location.getLastKnownPositionAsync({ maxAge: 600_000, requiredAccuracy: RADIUS });
    if (older) return older.coords;
    throw new Error('Could not find where you are. Turn on Location on your phone, go near a window and try again.');
  }
}

/** The first match for a typed address, or null. */
export async function findPlace(query: string): Promise<{ latitude: number; longitude: number; label: string } | null> {
  const [found] = await Location.geocodeAsync(query);
  if (!found) return null;
  const [address] = await Location.reverseGeocodeAsync(found);
  return { latitude: found.latitude, longitude: found.longitude, label: address?.formattedAddress ?? query };
}

function isInside(p: { latitude: number; longitude: number }, me: { latitude: number; longitude: number }): boolean {
  const metres = 111_320;
  const north = (p.latitude - me.latitude) * metres;
  const east = (p.longitude - me.longitude) * metres * Math.cos((me.latitude * Math.PI) / 180);
  return Math.hypot(north, east) <= RADIUS;
}

/** Says whether the user is at that place now. */
export async function addPlace(input: Omit<PlaceReminder, 'id' | 'on' | 'inside'>): Promise<boolean> {
  const inside = isInside(input, await here());
  write([{ ...input, id: String(Date.now()), on: true, inside }, ...getPlaces()]);
  await register();
  return inside;
}

export async function setPlaceOn(id: string, on: boolean): Promise<void> {
  const me = on ? await here() : null;
  write(getPlaces().map((p) => (p.id === id ? { ...p, on, inside: me ? isInside(p, me) : p.inside } : p)));
  await register();
}

export async function deletePlace(id: string): Promise<void> {
  write(getPlaces().filter((p) => p.id !== id));
  await register();
}
