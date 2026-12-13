import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect, useRef } from 'react';

import { formatClock, secondsBetween } from '@/domain/dates';
import { useNow } from '@/features/common/hooks';
import { Button, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

/** Counts up from the last logged set (spec §3.2). Optional chime every 30 s. */
export function RestTimer({ since, chime, onReady }: { since: string; chime: boolean; onReady: () => void }) {
  const t = useTheme();
  const now = useNow(500);
  const elapsed = secondsBetween(since, now);
  const player = useAudioPlayer(require('../../../assets/sounds/chime.wav'));
  const lastChimed = useRef(0);

  useEffect(() => {
    setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false }).catch(() => {});
  }, []);

  useEffect(() => {
    const mark = Math.floor(elapsed / 30);
    if (!chime || mark === 0 || mark === lastChimed.current) return;
    lastChimed.current = mark;
    player.seekTo(0).then(() => player.play()).catch(() => {});
  }, [elapsed, chime, player]);

  return (
    <Row
      accessibilityRole="timer"
      accessibilityLabel={`Resting ${formatClock(elapsed)}`}
      style={{ backgroundColor: t.colors.accentSoft, borderRadius: t.radius.lg, padding: t.space.md, justifyContent: 'space-between' }}>
      <T kind="eyebrow" style={{ color: t.scheme === 'light' ? t.colors.accentText : t.colors.text }}>Rest</T>
      <T kind="metric" style={{ flex: 1, textAlign: 'center' }}>
        {formatClock(elapsed)}
      </T>
      <Button compact kind="secondary" label="Ready" onPress={onReady} />
    </Row>
  );
}
