import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { EMPTY_SHARED_STATE, type LiveTimer, type ServerInfo, type SharedState } from '../src/sync/types';
import { parseLiveTimer, parseSharedState } from '../src/sync/validate';

/**
 * Servidor do placar na rede local:
 * - serve o app compilado (dist/);
 * - guarda o estado da competição em disco;
 * - envia atualizações aos telões por Server-Sent Events (/api/events);
 * - só aceita alterações vindas do próprio computador (o placar).
 */

export interface AppOptions {
  /** Pasta com o app compilado (dist/). */
  distDir: string;
  /** Arquivo JSON onde o estado é gravado. */
  dataFile: string;
  /** Quem pode alterar o estado. Padrão: só conexões do próprio computador. */
  isTrusted?: (request: IncomingMessage) => boolean;
  /** Endereços exibidos para abrir o telão. */
  addresses?: string[];
}

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const KEEPALIVE_MS = 15_000;

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/** true se a conexão vem do próprio computador. */
export const isLoopbackAddress = (address: string | undefined): boolean =>
  address !== undefined && LOOPBACK.has(address);

const isLoopbackRequest = (request: IncomingMessage): boolean => isLoopbackAddress(request.socket.remoteAddress);

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  // Exigir JSON impede que outra página aberta no placar envie formulários "simples" ao servidor.
  if (!request.headers['content-type']?.startsWith('application/json')) {
    throw new HttpError(415, 'Envie application/json.');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Conteúdo grande demais.');
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf-8')) as unknown;
  } catch {
    throw new HttpError(400, 'JSON inválido.');
  }
}

async function loadState(dataFile: string): Promise<SharedState> {
  try {
    return parseSharedState(JSON.parse(await readFile(dataFile, 'utf-8'))) ?? EMPTY_SHARED_STATE;
  } catch {
    return EMPTY_SHARED_STATE;
  }
}

export async function createApp(options: AppOptions): Promise<Server> {
  const { distDir, dataFile, isTrusted = isLoopbackRequest, addresses = [] } = options;
  const root = resolve(distDir);

  let state = await loadState(dataFile);
  let live: LiveTimer | null = null;
  const clients = new Set<ServerResponse>();
  let writing: Promise<void> = Promise.resolve();

  const broadcast = (event: 'state' | 'live', data: unknown): void => {
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of clients) client.write(message);
  };

  // Gravação atômica (arquivo temporário + rename), uma de cada vez.
  const persist = (snapshot: SharedState): Promise<void> => {
    writing = writing.then(async () => {
      await mkdir(dirname(dataFile), { recursive: true });
      const temporary = `${dataFile}.tmp`;
      await writeFile(temporary, JSON.stringify(snapshot, null, 2), 'utf-8');
      await rename(temporary, dataFile);
    });
    return writing;
  };

  const requireTrusted = (request: IncomingMessage): void => {
    if (!isTrusted(request)) throw new HttpError(403, 'Somente o computador do placar pode alterar os dados.');
  };

  const openEvents = (request: IncomingMessage, response: ServerResponse): void => {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
    });
    response.write('retry: 2000\n\n');
    response.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
    if (live) response.write(`event: live\ndata: ${JSON.stringify(live)}\n\n`);
    clients.add(response);
    // Comentário periódico: mantém a conexão aberta em roteadores que derrubam conexões paradas.
    const keepAlive = setInterval(() => response.write(': ping\n\n'), KEEPALIVE_MS);
    request.on('close', () => {
      clearInterval(keepAlive);
      clients.delete(response);
    });
  };

  const serveStatic = async (pathname: string, response: ServerResponse): Promise<void> => {
    let decoded: string;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      throw new HttpError(400, 'Caminho inválido.');
    }
    const target = normalize(join(root, decoded));
    // Impede sair da pasta dist/ com "../".
    if (target !== root && !target.startsWith(root + sep)) throw new HttpError(403, 'Caminho inválido.');

    const filePath = target === root ? join(root, 'index.html') : target;
    const file = await readFile(filePath).catch(() => null);
    if (file) {
      response.writeHead(200, {
        'Content-Type': CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream',
        // Arquivos de assets/ têm hash no nome: podem ficar em cache; o resto, não.
        'Cache-Control': decoded.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      });
      response.end(file);
      return;
    }
    if (extname(target) !== '') throw new HttpError(404, 'Não encontrado.');

    // Rotas sem extensão caem no app.
    const index = await readFile(join(root, 'index.html')).catch(() => null);
    if (!index) throw new HttpError(503, 'App não compilado. Rode "npm run build".');
    response.writeHead(200, { 'Content-Type': CONTENT_TYPES['.html'], 'Cache-Control': 'no-cache' });
    response.end(index);
  };

  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const url = new URL(request.url ?? '/', 'http://placar');
    const route = `${request.method ?? 'GET'} ${url.pathname}`;

    switch (route) {
      case 'GET /api/info': {
        const info: ServerInfo = { canEdit: isTrusted(request), addresses };
        return sendJson(response, 200, info);
      }
      case 'GET /api/state':
        return sendJson(response, 200, state);
      case 'GET /api/events':
        return openEvents(request, response);
      case 'PUT /api/state': {
        requireTrusted(request);
        const next = parseSharedState(await readJsonBody(request));
        if (!next) throw new HttpError(400, 'Estado inválido.');
        state = next;
        broadcast('state', state);
        await persist(state);
        return sendJson(response, 200, { ok: true });
      }
      case 'POST /api/live': {
        requireTrusted(request);
        const next = parseLiveTimer(await readJsonBody(request));
        if (!next) throw new HttpError(400, 'Cronômetro inválido.');
        live = next;
        broadcast('live', live);
        return sendJson(response, 200, { ok: true });
      }
    }

    if (url.pathname.startsWith('/api/')) throw new HttpError(404, 'Rota desconhecida.');
    if (request.method !== 'GET' && request.method !== 'HEAD') throw new HttpError(405, 'Método não permitido.');
    return serveStatic(url.pathname, response);
  };

  const server = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      const status = error instanceof HttpError ? error.status : 500;
      const message = error instanceof Error ? error.message : 'Erro interno.';
      if (!response.headersSent) sendJson(response, status, { error: message });
      else response.end();
    });
  });

  return server;
}
