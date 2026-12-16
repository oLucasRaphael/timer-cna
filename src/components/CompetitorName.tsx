import './CompetitorName.css';

interface CompetitorNameProps {
  name: string;
}

/** Telão: nome do competidor atual (somente leitura). */
export function CompetitorName({ name }: CompetitorNameProps) {
  return (
    <div className="competitor-name">
      <span className="competitor-name__label">Competidor</span>
      <span className="competitor-name__value">{name.trim() || '—'}</span>
    </div>
  );
}
