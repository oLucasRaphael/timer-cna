import { Cast } from 'lucide-react';
import type { PublishStatus } from '../sync/useStatePublisher';
import './ShareStatus.css';

interface ShareStatusProps {
  status: PublishStatus;
  addresses: readonly string[];
}

/** No placar: mostra o endereço do telão e se os dados estão chegando ao servidor. */
export function ShareStatus({ status, addresses }: ShareStatusProps) {
  const ok = status === 'ok' || status === 'syncing';
  return (
    <div className={`share-status${ok ? '' : ' share-status--error'}`} role="status">
      <Cast aria-hidden size="1.1em" />
      {ok ? (
        <span>
          Telão:{' '}
          {addresses.length > 0 ? (
            addresses.map((address) => (
              <strong key={address} className="share-status__address">
                {address.replace(/^http:\/\//, '')}
              </strong>
            ))
          ) : (
            <strong>sem rede</strong>
          )}
        </span>
      ) : (
        <span>Telão: sem conexão com o servidor (tentando de novo…)</span>
      )}
    </div>
  );
}
