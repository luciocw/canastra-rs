<p align="center">
  <img src=".github/assets/banner.jpg" alt="Canastra do RS — as cinco canastras do Rio Grande do Sul, no celular, mesmo sem internet" width="100%">
</p>

# Canastra do RS

Um PWA para jogar as cinco canastras que se jogam no Rio Grande do Sul contra bots, no celular, mesmo sem internet. O motor de regras é TypeScript puro e testado; a mesa é React.

- **Variantes:** canastra tradicional, buraco, tranca, canastra só com 2 e canastra uruguaia.
- **Modos:** em dupla (você e um bot contra dois bots) ou mano a mano (você contra um bot).
- **Offline:** depois da primeira visita, o app abre sem internet e pode ser instalado na tela inicial.
- **Partida salva:** a partida em andamento fica no aparelho e aparece em "Continuar a partida".

As regras de cada variante vêm do documento "Canastra no RS — as 5 variantes", escrito no planejamento do projeto.

## Como rodar

Precisa de Node 20 ou mais novo.

```bash
npm install
npm run dev        # abre a mesa em http://localhost:5173/canastra-rs/
```

Outros comandos, todos na raiz:

| Comando | O que faz |
| --- | --- |
| `npm test` | Roda os testes do motor e da mesa (Vitest) |
| `npm run typecheck` | Confere os tipos dos dois pacotes |
| `npm run lint` | ESLint com typescript-eslint, sem `any` e sem `as` |
| `npm run check` | Os três acima, na ordem |
| `npm run build` | Gera o site em `apps/web/dist` |
| `npm run preview` | Serve o build localmente para testar o PWA |

## Estrutura

```
packages/engine/      motor de regras, sem dependências
  src/cards.ts        baralho, cartas e coringas
  src/variants.ts     as 5 variantes como configuração
  src/melds.ts        reconhece sequências, trincas e canastras
  src/game.ts         estado da partida, turnos e jogadas
  src/scoring.ts      pontuação de cada mão
  src/bot.ts          heurística dos bots
  test/               testes de jogos, turno e partidas inteiras entre bots
apps/web/             a mesa (Vite + React + vite-plugin-pwa)
  src/useTable.ts     estado da mesa: seleção, cartas separadas e vez dos bots
  src/components/     início, mesa, mão, jogos, placar e regras
  test/               testes da mesa com happy-dom
.github/workflows/    verificação nas branches e publicação no GitHub Pages
```

### Como o motor funciona

- O estado é imutável. `applyAction(estado, jogador, ação)` devolve o novo estado ou uma mensagem de erro em português, pronta para mostrar na tela.
- As ações são quatro: `comprar`, `pegar-lixo`, `baixar` (jogos novos e cartas em jogos que já estão na mesa) e `descartar`.
- Cada variante é um objeto de configuração (`VariantConfig`): tamanho da mão, curingas, se tem morto, tipos de jogo, regras do lixo, mínimo de abertura, bônus e pontuação. O resto do motor só lê essa configuração.
- O embaralhamento usa uma semente (mulberry32), então uma partida é reproduzível nos testes.
- Para saber se um jogo vale, o motor testa todas as leituras possíveis dos 2 (natural ou coringa) e do Ás (baixo ou alto) e fica com a que usa menos coringas.

### Como a mesa funciona

- Você toca nas cartas para escolher. Com 3 ou mais escolhidas, **Separar jogo** guarda um jogo novo; tocando num jogo seu na mesa, as cartas escolhidas vão para ele. **Baixar** manda tudo o que foi separado de uma vez, o que permite cumprir o mínimo de abertura com vários jogos.
- Para pegar o lixo, escolha as cartas da mão que formam jogo com a carta de cima e toque em **Pegar o lixo**. Na só com 2, sem escolher nada, a carta vai para o primeiro jogo seu onde ela encaixa.
- Os bots jogam um de cada vez, com uma pequena pausa, e a linha de status conta o que cada um fez.

## Publicação

O workflow `deploy.yml` publica no GitHub Pages a cada push na `main`, depois de passar tipos, lint, testes e build. O endereço fica `https://luciocw.github.io/canastra-rs/`.

Para funcionar, o Pages precisa estar ligado no repositório em **Settings > Pages > Build and deployment > Source: GitHub Actions**. Em repositório privado, o GitHub só oferece Pages nos planos pagos; no plano gratuito, o repositório precisa ser público.

## O que está implementado

| Variante | Cartas | Jogos | Lixo | Bater |
| --- | --- | --- | --- | --- |
| Tradicional | 2 baralhos + 2 curingas, 15 cartas | Sequência do 4 ao Ás, trinca só de Ás, 1 coringa por jogo | 3 preto e coringa descartado trancam; pega com 2 cartas sem coringa | Precisa de canastra real; abertura de 75 ou 120 |
| Buraco | 2 baralhos + 4 curingas, 11 cartas, 2 mortos | Só sequência, Ás nas duas pontas, 2 do naipe vale natural | Pega tudo com jogo formado | Morto + canastra limpa |
| Tranca | 2 baralhos, 11 cartas, 2 mortos | Sequência do 4 ao Ás e trincas; 3 não baixa | 3 preto tranca | Morto + canastra limpa |
| Só com 2 | 2 baralhos, 13 cartas | Sequência com Ás nas duas pontas, 3 baixa, trinca só de Ás sem coringa | 3 preto e 2 descartado trancam; a carta pode ir para jogo da mesa | Qualquer canastra; abertura de 75 a partir de 1000 |
| Uruguaia | 2 baralhos + 4 curingas, 11 cartas | Só trinca, um jogo por valor, até 3 coringas | 3 preto tranca; lixo congelado com coringa ou antes de baixar | Qualquer canastra; abertura de 15 a 120 |

A pontuação de cada mão soma cartas na mesa, canastras (real, limpa e suja, com os valores de cada variante), 3 vermelhos, batida e morto, e desconta as cartas que ficaram na mão. Ganha quem passar da meta da variante: 5000 na tradicional e na uruguaia, 3000 no buraco e na tranca, 2000 na só com 2.

## Simplificações e o que falta

Estas regras do documento ainda não estão no motor:

- **3 jogadores:** só há dupla (4 jogadores) e mano a mano (2).
- **Uruguaia a dois:** quem joga mano a mano deveria comprar 2 cartas do monte; aqui compra 1.
- **Tradicional, resto do lixo:** as cartas de baixo do lixo já podem ser usadas na mesma vez; a regra diz que só na rodada seguinte.
- **Uruguaia, 3 preto na batida:** não dá para baixar a trinca de 3 pretos ao bater.
- **Buraco e tranca:** não há diferença entre bater direto e bater indireto, nem a regra de dupla "vulnerável".
- **"Posso bater?":** ninguém pergunta ao parceiro antes de bater.
- **Coringa que muda de lugar:** ao juntar cartas, o motor relê o jogo inteiro, então um coringa pode trocar de posição na sequência.

E na mesa:

- Os bots usam uma heurística simples. Na tradicional, eles raramente fazem canastra real, então uma partida entre bots pode passar de 50 mãos.
- Não há desfazer depois de baixar ou descartar.
- Não há sons, animações de compra ou dicas de jogada.

## Próximas fases

1. **Fase 1 (esta):** motor das 5 variantes com testes, mesa contra bots e PWA.
2. **Fase 2:** completar as regras da lista acima, bots melhores (contar cartas, guardar coringa, pensar na dupla), desfazer, dicas e estatísticas.
3. **Fase 3:** jogo online com amigos. Falta decidir entre duas opções:
   - **Supabase (recomendada):** salas, convite por link, partida que continua se alguém cair e o servidor como juiz das jogadas. O plano gratuito deve bastar para um grupo pequeno de amigos.
   - **P2P (WebRTC):** sem servidor de jogo, mas a partida depende do aparelho de quem criou a sala e é mais fácil trapacear.
4. **Fase 4:** 3 jogadores, ranking entre amigos e variantes da casa (regras que cada família muda).
