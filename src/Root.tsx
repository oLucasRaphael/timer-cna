import { App } from './App';
import { ViewerApp } from './viewer/ViewerApp';
import { useServerInfo } from './sync/useServerInfo';

/** Força a tela de telão (útil num segundo monitor do próprio placar): http://localhost:8080/?telao */
const forceViewer = new URLSearchParams(window.location.search).has('telao');

/**
 * Escolhe a tela:
 * - servido pelo servidor do placar e acessado de outro computador → telão (somente leitura);
 * - no próprio computador do placar, ou sem servidor → placar.
 */
export function Root() {
  const server = useServerInfo();
  if (server.status === 'checking') return null;
  if (server.status === 'connected' && (!server.canEdit || forceViewer)) return <ViewerApp />;
  return <App server={server} />;
}
