/**
 * Health Connect (Android) through Repline's own native module (modules/repline-health).
 * Every record uses clientRecordId = the Repline row id, so writes are idempotent upserts.
 * When the module or Health Connect is missing, every call reports "unavailable" and logging carries on.
 */
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export type HcStatus = 'available' | 'not_installed' | 'update_required' | 'unsupported';

export interface HcExerciseSession {
  clientRecordId: string;
  title: string;
  startTime: string; // ISO with offset
  endTime: string;
  exerciseType: 'strength_training' | 'other';
  notes: string | null;
}

export interface HcNutrition {
  clientRecordId: string;
  name: string;
  startTime: string;
  endTime: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  energyKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

interface NativeHealth {
  getStatus(): Promise<HcStatus>;
  hasWritePermissions(): Promise<boolean>;
  requestWritePermissions(): Promise<boolean>;
  upsertExerciseSession(s: HcExerciseSession): Promise<void>;
  upsertNutrition(n: HcNutrition): Promise<void>;
  deleteByClientIds(kind: 'exercise' | 'nutrition', ids: string[]): Promise<void>;
  openPlayStore(): void;
}

const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeHealth>('ReplineHealth') : null;

export async function hcStatus(): Promise<HcStatus> {
  if (!native) return 'unsupported';
  try {
    return await native.getStatus();
  } catch {
    return 'unsupported';
  }
}

export const hcHasPermissions = async () => (native ? native.hasWritePermissions() : false);
export const hcRequestPermissions = async () => (native ? native.requestWritePermissions() : false);
export const hcOpenStore = () => native?.openPlayStore();

function need(): NativeHealth {
  if (!native) throw new Error('Health Connect is not available on this phone.');
  return native;
}

export const hcUpsertSession = (s: HcExerciseSession) => need().upsertExerciseSession(s);
export const hcUpsertNutrition = (n: HcNutrition) => need().upsertNutrition(n);
export const hcDelete = (kind: 'exercise' | 'nutrition', ids: string[]) => need().deleteByClientIds(kind, ids);
