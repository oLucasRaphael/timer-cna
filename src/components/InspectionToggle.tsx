import { Hourglass } from 'lucide-react';
import './InspectionToggle.css';

interface InspectionToggleProps {
  enabled: boolean;
  disabled: boolean;
  onChange: (enabled: boolean) => void;
}

export function InspectionToggle({ enabled, disabled, onChange }: InspectionToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      className={`inspection-toggle${enabled ? ' inspection-toggle--on' : ''}`}
      disabled={disabled}
      onClick={() => onChange(!enabled)}
    >
      <Hourglass aria-hidden size="1.2em" />
      <span>Inspeção 15s</span>
      <span className="inspection-toggle__state">{enabled ? 'Ligada' : 'Desligada'}</span>
    </button>
  );
}
