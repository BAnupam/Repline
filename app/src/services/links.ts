import { Alert, Linking } from 'react-native';

/** Opens a web link; if the phone has no browser, shows the address instead of failing silently. */
export async function openLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('No browser found', `Open this address on another device:\n${url}`);
  }
}
