import { networkInterfaces } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';

/** Ponto de entrada: `npm start` (depois de `npm run build`). */

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '..');
const port = Number(process.env.PORT ?? 8080);

/** Endereços IPv4 desta máquina na rede local. */
function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((net) => net !== undefined && net.family === 'IPv4' && !net.internal)
    .map((net) => `http://${net!.address}:${port}`);
}

const addresses = lanAddresses();
const server = await createApp({
  distDir: resolve(projectRoot, 'dist'),
  dataFile: resolve(projectRoot, 'data', 'competicao.json'),
  addresses,
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`A porta ${port} já está em uso. Feche o outro programa ou rode com PORT=8081 npm start.`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

server.listen(port, () => {
  console.log('');
  console.log('  Placar Ctrl+Play rodando.');
  console.log('');
  console.log(`  Neste computador (placar, com o QiYi):  http://localhost:${port}`);
  if (addresses.length > 0) {
    console.log('  Nos outros computadores (telão):');
    for (const address of addresses) console.log(`    ${address}`);
  } else {
    console.log('  Nenhuma rede encontrada: conecte este computador à rede da escola.');
  }
  console.log('');
  console.log('  Para parar: Ctrl+C');
  console.log('');
});
