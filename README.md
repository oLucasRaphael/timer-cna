# timer-cna

Timer de cubo mágico 3x3 para a competição da Ctrl+Play. Vite + React + TypeScript, sem back-end. Os tempos ficam salvos no `localStorage` do navegador.

## Rodar

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/ (funciona offline, fonte incluída)
npm run preview  # serve o build
npm test         # testes (decodificador Stackmat, regras de salvamento)
```

> O navegador só libera o microfone em `localhost` ou HTTPS. Use `npm run dev` ou `npm run preview` na própria máquina. Abrir o `dist/index.html` direto como arquivo não funciona no modo QiYi.

## Placar e telão na rede da escola

Um computador é o **placar**: registra os tempos, com o QiYi ou o teclado. Os outros são **telões**: veem tudo ao vivo, sem poder editar.

**No computador do placar** (precisa do Node.js):

```bash
npm install
npm run build
npm start
```

O terminal mostra dois endereços:

- **`http://localhost:8080`:** abra neste computador. É o placar, e o QiYi funciona aqui.
- **`http://192.168.x.x:8080`:** abra nos outros computadores, no navegador. É o telão: não precisa instalar nada.

O placar mostra no topo o endereço do telão e avisa se perder a conexão com o servidor. O telão mostra "Ao vivo" ou "Reconectando ao placar…", e reconecta sozinho.

Para usar um segundo monitor como telão no próprio computador do placar, abra `http://localhost:8080/?telao`.

### Se o telão não abrir

- **Firewall do Windows:** na primeira vez que rodar `npm start`, o Windows pergunta se libera o Node.js. Marque **Redes privadas** e permita. Se já negou, libere em *Firewall do Windows › Permitir um aplicativo*.
- **Rede:** todos precisam estar na mesma rede. Algumas redes Wi-Fi de escola isolam os aparelhos entre si. Nesse caso, use um roteador próprio ou fale com a TI. Teste antes do dia da competição.
- **O endereço mudou:** o IP pode mudar quando o computador reconecta na rede. O terminal e o topo do placar mostram sempre o endereço atual.
- **Porta ocupada:** rode com outra porta: `PORT=8081 npm start`. No PowerShell: `$env:PORT=8081; npm start`.

### Onde ficam os dados

- O servidor grava tudo em `data/competicao.json`.
- O navegador do placar também guarda uma cópia. Se os dados do navegador forem apagados, o placar recupera os tempos do servidor ao abrir.
- **Para começar uma competição do zero:** pare o servidor, apague `data/competicao.json` e limpe os dados do site no navegador do placar.

### Desenvolvimento

- `npm start` roda o servidor (porta 8080).
- Em outro terminal, `npm run dev` roda o app em modo de desenvolvimento e encaminha `/api` para o servidor.
- Sem o servidor, o app funciona sozinho, como antes, sem telão.

## Como usar

- **Segure ESPAÇO**: o tempo fica vermelho e, após 0,3 s, verde. **Solte** para iniciar.
- **Qualquer tecla** para o timer.
- **Inspeção 15s** (botão no canto superior esquerdo): aperte e solte ESPAÇO para começar a contagem. Passou de 15 s: +2. Passou de 17 s: DNF. **Esc** cancela.
- **+2 / DNF / Apagar** agem sobre o último tempo do competidor. Na lista lateral, cada tempo pode ser apagado.
- A lista mostra só os tempos do **competidor digitado**.
- **Próximo competidor:** clique no botão **Próximo** ou aperte **N**. O campo de nome é limpo e fica pronto para digitar. Digite o nome e aperte Enter para liberar o timer. Quando o competidor atual completa as 5 tentativas, o botão pisca em laranja.
- Para voltar a um competidor anterior, basta digitar o nome dele de novo. Os tempos continuam salvos.

## Modo Cronômetro QiYi (sinal Stackmat)

O cronômetro QiYi, ligado por cabo na entrada de microfone, vira a fonte oficial do tempo. O app passa a ser o placar.

1. No canto superior esquerdo, escolha **Cronômetro QiYi**. O navegador pede permissão para usar o microfone.
2. Escolha a **entrada de áudio** onde o cabo está ligado e confira se o indicador mostra **Sinal OK** (verde).
   - **Sem sinal** (vermelho): não chega áudio. Confira o cabo, se o QiYi está ligado e a entrada escolhida.
   - **Sinal não reconhecido** (laranja): chega áudio, mas nenhum pacote válido. Provavelmente é a entrada errada.
   - A linha de diagnóstico mostra o nível do áudio, os pacotes OK e com erro, a polaridade e o tamanho do pacote.
3. O controle pelo espaço fica desligado. As mãos no QiYi deixam o tempo vermelho, e "pronto" o deixa verde. O tempo aparece ao vivo.
4. Ao parar, o tempo é **salvo sozinho, uma única vez**, para o competidor atual.
5. Se o tempo finalizado aparecer sem o app ter visto o cronômetro rodando, nada é salvo sozinho. Isso acontece quando o sinal cai durante o solve ou quando a conexão é feita depois. Nesses casos aparece o botão **Salvar este tempo**, que salva uma vez só, ou **×** para descartar.
6. **+2** e **DNF** continuam manuais, nos botões de sempre.

Observações:
- A inspeção de 15 s fica desligada neste modo.
- O app desliga o cancelamento de eco, a supressão de ruído e o ganho automático do microfone, porque eles distorcem o sinal.
- Notebooks com uma entrada só para fone e microfone (P2 de 4 polos) podem precisar de um adaptador para separar o microfone.

### Como funciona

- **Decodificador** ([src/stackmat/](src/stackmat/)): é uma função pura e roda num AudioWorklet. O protocolo foi implementado a partir da descrição do formato, sem código de terceiros.
- **Transmissão:** serial 1200 baud 8N1.
- **Pacote:** `[estado][M][S][S][C][C][checksum][LF][CR]`, com 5 dígitos (9 bytes), ou 6 dígitos com o milésimo (10 bytes).
- **Checksum:** 64 + a soma dos dígitos.
- **Polaridade:** o decodificador tenta as duas, porque o sinal pode chegar invertido.

## Ranking

- A lateral tem duas abas, **Tempos** e **Ranking**. Aperte **R** para alternar.
- **Critério: média de 5 (Ao5)**, padrão WCA. Contam as 5 primeiras tentativas de cada competidor. Descarta-se o melhor e o pior tempo, e a média é feita com os 3 do meio.
- **DNF:** um DNF conta como o pior tempo. Com 2 ou mais, a média vira DNF.
- **Empate:** o melhor tempo individual desempata. Se ainda empatar, os dois ficam na mesma posição.
- **Médias DNF** vêm depois das médias válidas.
- **Em andamento:** quem ainda não fez as 5 tentativas aparece embaixo, com o progresso (ex.: 3/5).
- **Tentativas extras:** a partir da 6ª, aparecem esmaecidas na lista e não contam. Para refazer uma tentativa, apague-a.
- **Nomes:** maiúsculas e espaços nas pontas são ignorados ("Ana" e " ana " são a mesma pessoa).

## Cores

As cores foram estimadas a partir do logo e ficam em `src/styles/variables.css`. Troque lá pelos códigos oficiais.
