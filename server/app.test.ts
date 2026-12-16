import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp, isLoopbackAddress, type AppOptions } from './app';
import type { Solve } from '../src/types';

const solve = (id: string, timeMs: number): Solve => ({
  id,
  competitor: 'Ana',
  timeMs,
  penalty: 'none',
  createdAt: 1_700_000_000_000,
});

let workDir: string;
let distDir: string;
let dataFile: string;
const servers: Server[] = [];

async function start(options: Partial<AppOptions> = {}): Promise<string> {
  const server = await createApp({ distDir, dataFile, addresses: ['http://192.168.0.10:8080'], ...options });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const putJson = (url: string, body: unknown, method = 'PUT'): Promise<Response> =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Lê eventos SSE de uma resposta, esperando pelo próximo evento com o nome dado. */
function eventReader(response: Response): (name: string) => Promise<unknown> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  return async (name) => {
    for (;;) {
      const blocks = buffer.split('\n\n');
      for (let i = 0; i < blocks.length - 1; i++) {
        const lines = (blocks[i] ?? '').split('\n');
        const event = lines.find((l) => l.startsWith('event: '))?.slice(7);
        const data = lines.find((l) => l.startsWith('data: '))?.slice(6);
        if (event === name && data !== undefined) {
          buffer = blocks.slice(i + 1).join('\n\n');
          return JSON.parse(data) as unknown;
        }
      }
      const { value, done } = await reader.read();
      if (done) throw new Error(`fluxo terminou antes do evento ${name}`);
      buffer += decoder.decode(value, { stream: true });
    }
  };
}

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), 'placar-'));
  distDir = join(workDir, 'dist');
  dataFile = join(workDir, 'data', 'competicao.json');
  await mkdir(join(distDir, 'assets'), { recursive: true });
  await writeFile(join(distDir, 'index.html'), '<!doctype html><title>app</title>');
  await writeFile(join(distDir, 'assets', 'app-123.js'), 'console.log(1)');
  await writeFile(join(workDir, 'segredo.txt'), 'não pode vazar');
});

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  await rm(workDir, { recursive: true, force: true });
});

describe('isLoopbackAddress', () => {
  it('aceita só o próprio computador', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('::1')).toBe(true);
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('192.168.0.20')).toBe(false);
    expect(isLoopbackAddress('::ffff:192.168.0.20')).toBe(false);
    expect(isLoopbackAddress(undefined)).toBe(false);
  });
});

describe('servidor do placar', () => {
  it('informa que o próprio computador pode editar e os endereços do telão', async () => {
    const base = await start();
    expect(await (await fetch(`${base}/api/info`)).json()).toEqual({
      canEdit: true,
      addresses: ['http://192.168.0.10:8080'],
    });
  });

  it('salva o estado, devolve e grava em disco', async () => {
    const base = await start();
    const state = { competitor: 'Ana', solves: [solve('a', 9_870)] };
    expect((await putJson(`${base}/api/state`, state)).status).toBe(200);
    expect(await (await fetch(`${base}/api/state`)).json()).toEqual(state);
    expect(JSON.parse(await readFile(dataFile, 'utf-8'))).toEqual(state);
  });

  it('recupera o estado gravado ao reiniciar', async () => {
    const first = await start();
    await putJson(`${first}/api/state`, { competitor: 'Bia', solves: [solve('b', 5_000)] });
    const second = await start();
    expect(await (await fetch(`${second}/api/state`)).json()).toMatchObject({ competitor: 'Bia' });
  });

  it('rejeita estado inválido e conteúdo que não é JSON', async () => {
    const base = await start();
    expect((await putJson(`${base}/api/state`, { competitor: 'Ana', solves: [{ id: 1 }] })).status).toBe(400);
    expect((await putJson(`${base}/api/live`, { phase: 'voando', text: '', runningMs: null }, 'POST')).status).toBe(400);
    const form = await fetch(`${base}/api/state`, { method: 'PUT', body: 'competitor=x' });
    expect(form.status).toBe(415);
  });

  it('outros computadores só leem: alterações são recusadas', async () => {
    const base = await start({ isTrusted: () => false });
    expect(await (await fetch(`${base}/api/info`)).json()).toMatchObject({ canEdit: false });
    expect((await putJson(`${base}/api/state`, { competitor: 'X', solves: [] })).status).toBe(403);
    expect((await putJson(`${base}/api/live`, { phase: 'idle', text: '', runningMs: null }, 'POST')).status).toBe(403);
    expect((await fetch(`${base}/api/state`)).status).toBe(200);
  });

  it('envia o estado e o cronômetro ao vivo aos telões em tempo real', async () => {
    const base = await start();
    await putJson(`${base}/api/state`, { competitor: 'Ana', solves: [] });

    const events = await fetch(`${base}/api/events`);
    expect(events.headers.get('content-type')).toContain('text/event-stream');
    const next = eventReader(events);
    expect(await next('state')).toEqual({ competitor: 'Ana', solves: [] });

    await putJson(`${base}/api/live`, { phase: 'running', text: '00:01.00', runningMs: 1_000 }, 'POST');
    expect(await next('live')).toEqual({ phase: 'running', text: '00:01.00', runningMs: 1_000 });

    await putJson(`${base}/api/state`, { competitor: 'Ana', solves: [solve('a', 7_000)] });
    expect(await next('state')).toMatchObject({ solves: [{ id: 'a', timeMs: 7_000 }] });
  });

  it('telão que chega depois recebe o último cronômetro ao vivo', async () => {
    const base = await start();
    await putJson(`${base}/api/live`, { phase: 'stopped', text: '00:09.87', runningMs: null }, 'POST');
    const next = eventReader(await fetch(`${base}/api/events`));
    expect(await next('live')).toEqual({ phase: 'stopped', text: '00:09.87', runningMs: null });
  });

  it('serve o app, os assets e cai no index para rotas sem extensão', async () => {
    const base = await start();
    const index = await fetch(`${base}/`);
    expect(index.headers.get('content-type')).toContain('text/html');
    expect(await index.text()).toContain('<title>app</title>');

    const asset = await fetch(`${base}/assets/app-123.js`);
    expect(asset.headers.get('content-type')).toContain('javascript');
    expect(asset.headers.get('cache-control')).toContain('immutable');

    expect(await (await fetch(`${base}/telao`)).text()).toContain('<title>app</title>');
    expect((await fetch(`${base}/assets/nao-existe.js`)).status).toBe(404);
    expect((await fetch(`${base}/api/nada`)).status).toBe(404);
  });

  it('não deixa sair da pasta do app', async () => {
    const base = await start();
    for (const path of ['/..%2fsegredo.txt', '/%2e%2e/segredo.txt', '/assets/..%2f..%2fsegredo.txt']) {
      const response = await fetch(`${base}${path}`);
      expect(await response.text(), path).not.toContain('não pode vazar');
    }
  });
});
