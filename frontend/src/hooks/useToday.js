import { useEffect, useState } from 'react';
import { dateKey } from '../game/daily';

/** Today's date, kept right when a page stays open past midnight. */
export default function useToday() {
  const [today, setToday] = useState(() => dateKey());
  useEffect(() => {
    const check = () => setToday(dateKey());
    const timer = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}
