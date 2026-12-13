/** 10 s undo after a delete (spec §5). The row is already tombstoned; Undo clears deleted_at. */
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

type Show = (message: string, undo: () => void) => void;
const UndoContext = createContext<Show>(() => {});

export function UndoProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [entry, setEntry] = useState<{ message: string; undo: () => void; key: number } | null>(null);
  const show = useCallback<Show>((message, undo) => setEntry({ message, undo, key: Date.now() }), []);

  useEffect(() => {
    if (!entry) return;
    const id = setTimeout(() => setEntry(null), 10_000);
    return () => clearTimeout(id);
  }, [entry]);

  return (
    <UndoContext.Provider value={show}>
      {children}
      {entry ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: t.space.lg, right: t.space.lg, bottom: insets.bottom + 96 }}>
          <Row accessibilityLiveRegion="polite" style={{ backgroundColor: t.colors.text, borderRadius: t.radius.md, paddingLeft: t.space.lg, paddingRight: t.space.sm, paddingVertical: t.space.xs, justifyContent: 'space-between' }}>
            <T kind="body" style={{ color: t.colors.bg, flex: 1 }}>
              {entry.message}
            </T>
            <Button
              compact
              kind="quiet"
              label="Undo"
              style={{ backgroundColor: 'transparent' }}
              onPress={() => {
                entry.undo();
                setEntry(null);
              }}
            />
          </Row>
        </View>
      ) : null}
    </UndoContext.Provider>
  );
}

export const useUndo = () => useContext(UndoContext);
