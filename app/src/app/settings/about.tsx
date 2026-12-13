import Constants from 'expo-constants';
import { router } from 'expo-router';
import { openLink } from '@/services/links';

import { Button, Card, Em, Screen, T } from '@/ui/primitives';

export default function About() {
  return (
    <Screen>
      <T kind="title">
        Repline <Em>v{Constants.expoConfig?.version ?? '0.1.0'}</Em>
      </T>
      <Card>
        <T kind="heading">Privacy</T>
        <T kind="body">Your journal stays on this phone. Meal text and photos are sent only to the AI provider you chose, and only when you log a meal. There are no analytics and no crash reporting.</T>
        <T kind="body">Repline is for tracking only. It does not give medical or nutrition advice.</T>
      </Card>
      <Card>
        <T kind="heading">Credits</T>
        <T kind="body">Exercise library: free-exercise-db by yuhonas, released into the public domain (Unlicense). Images are loaded from its GitHub repository.</T>
        <Button kind="quiet" label="free-exercise-db on GitHub" onPress={() => openLink('https://github.com/yuhonas/free-exercise-db')} />
        <T kind="body">Inspired by openGym. Built with Expo, React Native, Drizzle ORM and other open-source software.</T>
        <Button kind="quiet" label="Open-source licences" onPress={() => router.push('/settings/licenses')} />
        <T kind="small">Repline itself is open source under the MIT License.</T>
      </Card>
    </Screen>
  );
}
