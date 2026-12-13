/** API keys live only in the OS keystore (expo-secure-store). Never logged, never exported. */
import * as SecureStore from 'expo-secure-store';

import type { ProviderId } from './ai/provider';

const keyName = (p: ProviderId) => `repline.ai-key.${p}`;

export const getApiKey = (p: ProviderId) => SecureStore.getItemAsync(keyName(p));
export const setApiKey = (p: ProviderId, value: string) => SecureStore.setItemAsync(keyName(p), value.trim());
export const deleteApiKey = (p: ProviderId) => SecureStore.deleteItemAsync(keyName(p));
