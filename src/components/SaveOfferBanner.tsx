import { Save, X } from 'lucide-react';
import { formatTime } from '../lib/format';
import './SaveOfferBanner.css';

interface SaveOfferBannerProps {
  timeMs: number;
  competitor: string;
  onSave: () => void;
  onDiscard: () => void;
}

/**
 * Aparece quando o cronômetro mostra um tempo finalizado sem que a passagem por "rodando"
 * tenha sido vista (queda de sinal ou conexão feita depois do solve).
 */
export function SaveOfferBanner({ timeMs, competitor, onSave, onDiscard }: SaveOfferBannerProps) {
  const name = competitor.trim() || 'Sem nome';
  return (
    <div className="save-offer" role="alert">
      <span className="save-offer__text">
        O tempo <strong>{formatTime(timeMs)}</strong> não foi salvo automaticamente.
      </span>
      <button type="button" className="save-offer__save" onClick={onSave}>
        <Save aria-hidden size="1.1em" />
        Salvar este tempo para {name}
      </button>
      <button type="button" className="save-offer__discard" onClick={onDiscard} aria-label="Descartar este tempo">
        <X aria-hidden size="1.1em" />
      </button>
    </div>
  );
}
