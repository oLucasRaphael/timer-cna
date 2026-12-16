# timer-cna

Timer de cubo mágico 3x3 para a competição da Ctrl+Play. Vite + React + TypeScript, sem back-end. Os tempos ficam salvos no `localStorage` do navegador.

## Rodar

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/ (funciona offline, fonte incluída)
npm run preview  # serve o build
```

## Como usar

- **Segure ESPAÇO**: o tempo fica vermelho e, após 0,3 s, verde. **Solte** para iniciar.
- **Qualquer tecla** para o timer.
- **Inspeção 15s** (botão no canto superior esquerdo): aperte e solte ESPAÇO para começar a contagem. Passou de 15 s: +2. Passou de 17 s: DNF. **Esc** cancela.
- **+2 / DNF / Apagar** agem sobre o último tempo do competidor. Na lista lateral, cada tempo pode ser apagado.
- A lista mostra só os tempos do **competidor digitado**.
- **Próximo competidor:** clique no botão **Próximo** ou aperte **N**. O campo de nome é limpo e fica pronto para digitar. Digite o nome e aperte Enter para liberar o timer. Quando o competidor atual completa as 5 tentativas, o botão pisca em laranja.
- Para voltar a um competidor anterior, basta digitar o nome dele de novo. Os tempos continuam salvos.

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
