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
- A lista mostra só os tempos do **competidor digitado**. Para trocar de competidor, digite outro nome e aperte Enter.

## Cores

As cores foram estimadas a partir do logo e ficam em `src/styles/variables.css`. Troque lá pelos códigos oficiais.
