import { formatTime } from '../lib/format';
import type { Ao5Result } from '../lib/ranking';

interface Ao5ValueProps {
  result: Ao5Result;
}

export function Ao5Value({ result }: Ao5ValueProps) {
  switch (result.status) {
    case 'done':
      return <>{formatTime(result.ms)}</>;
    case 'dnf':
      return <span className="text-dnf">DNF</span>;
    case 'pending':
      return <>—</>;
  }
}
