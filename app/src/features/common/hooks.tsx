import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

import { addDays, LocalDate, toLocalDate } from '@/domain/dates';

/** Re-renders every `ms` milliseconds; returns the current time. */
export function useNow(ms = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** The day shown on Today and Fuel (spec §3.5: the date header is shared). */
const DateContext = createContext<{ date: LocalDate; setDate: (d: LocalDate) => void } | null>(null);

export function SelectedDateProvider({ children }: { children: ReactNode }) {
  const [date, setDate] = useState(() => toLocalDate(new Date()));
  return <DateContext.Provider value={{ date, setDate }}>{children}</DateContext.Provider>;
}

export function useSelectedDate() {
  const c = useContext(DateContext);
  if (!c) throw new Error('useSelectedDate outside provider');
  const today = toLocalDate(new Date());
  return {
    date: c.date,
    today,
    isToday: c.date === today,
    setDate: (d: LocalDate) => c.setDate(d > today ? today : d),
    prev: () => c.setDate(addDays(c.date, -1)),
    next: () => c.setDate(c.date >= today ? today : addDays(c.date, 1)),
  };
}
