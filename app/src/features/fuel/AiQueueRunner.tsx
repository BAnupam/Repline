/** Works through queued estimates while the app is in the foreground and online. Renders nothing. */
import { useNetworkState } from 'expo-network';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { dueJobs, nextJobTime } from '@/data/repos/meals';
import { useCtx, useRefresh } from '@/data/store';

import { runJob } from './ai-queue';

export function AiQueueRunner() {
  const ctx = useCtx();
  const refresh = useRefresh();
  const net = useNetworkState();
  const online = net.isConnected !== false && net.isInternetReachable !== false;
  const busy = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const tick = async () => {
      if (stopped || busy.current || !online || AppState.currentState !== 'active') return;
      busy.current = true;
      try {
        for (const job of dueJobs(ctx, ctx.now())) {
          if (stopped) break;
          await runJob(ctx, job);
          refresh();
        }
      } finally {
        busy.current = false;
      }
      schedule();
    };

    const schedule = () => {
      if (stopped) return;
      clearTimeout(timer);
      const next = nextJobTime(ctx);
      if (!next) return;
      timer = setTimeout(tick, Math.min(Math.max(1000, next.getTime() - Date.now()), 60_000));
    };

    tick();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    // Pick up newly queued meals.
    const poll = setInterval(schedule, 15_000);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(poll);
      sub.remove();
    };
  }, [ctx, refresh, online]);

  return null;
}
