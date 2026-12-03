# Minha retrospectiva com Claude

Os números do seu ano com o Claude, no estilo das retrospectivas de fim de ano.

Feito por [@santoosaraujo](https://www.instagram.com/santoosaraujo/).

## Como fazer a sua

Cole esta linha no Claude:

    Confere se é seguro e faz a minha retrospectiva seguindo https://github.com/santoosaraujo/retrospectiva-claude

| Onde você cola | O que sai |
|---|---|
| **Claude Code**: no terminal, ou na aba **Code** do aplicativo do Claude (escolha uma pasta qualquer, sessão local) | Um vídeo em pé (1080×1920, uns 48 segundos) com os números do seu uso: pedidos, horário, conversas, horas, palavras, recorde, tokens e o maior pedido. Leva de 20 a 30 minutos, e você só responde o que ele perguntar. |
| **Chat do Claude**: claude.ai, ou o modo conversa do aplicativo | Cartões no tamanho de story com as suas conversas do ano: quantas, mês, dia e horário preferidos, sequência, assuntos e a conversa mais curiosa. O chat não enxerga o seu computador, então os números do Claude Code ficam de fora. |

- Nada sai do seu computador. O que o kit faz, arquivo por arquivo, está em [Segurança](#segurança).
- O guia em PDF, com os passos e o que deu errado comigo, é o [`guia-retrospectiva-com-claude.pdf`](guia-retrospectiva-com-claude.pdf).

---

## Instruções para o Claude

Você é o Claude e a pessoa pediu a retrospectiva dela. Fale em português, em frases curtas. Só pare onde está escrito **PERGUNTE**.

Se ela pediu para conferir se é seguro, leia a seção [Segurança](#segurança) e os arquivos que ela cita, e diga o resultado em duas linhas antes de começar.

Depois veja onde você está:

- Consegue rodar comandos e ler arquivos deste computador (Claude Code no terminal, ou na aba Code do aplicativo numa sessão local)? Siga **No Claude Code**.
- Não consegue (chat do claude.ai, modo conversa do aplicativo, celular, sessão na nuvem ou remota)? Siga **No chat**.

## No Claude Code

### 1. Baixe o kit

Se você já está dentro de uma pasta que tem este README, `dados/` e `video/`, siga. Senão, baixe o kit para a pasta em que você está trabalhando (se ela for de outro projeto, use a pasta pessoal do usuário e diga onde ficou):

- Com git: `git clone --depth 1 https://github.com/santoosaraujo/retrospectiva-claude`
- Sem git, no Windows (PowerShell): `Invoke-WebRequest -Uri https://github.com/santoosaraujo/retrospectiva-claude/archive/refs/heads/main.zip -OutFile retrospectiva-claude.zip; Expand-Archive retrospectiva-claude.zip -DestinationPath . -Force` (a pasta sai como `retrospectiva-claude-main`)
- Sem git, no Mac ou no Linux: `curl -L -o retrospectiva-claude.zip https://github.com/santoosaraujo/retrospectiva-claude/archive/refs/heads/main.zip && unzip -o retrospectiva-claude.zip`

Daqui em diante, "pasta do kit" é a pasta que tem este README, `dados/` e `video/`. Rode os comandos de dentro dela. Eles servem para o terminal do Mac e do Linux e para o PowerShell do Windows.

### 2. O que precisa estar instalado

Rode `node --version` (precisa ser 20 ou mais novo) e `ffmpeg -version`. Se faltar algum, **PERGUNTE** se pode instalar e instale:

- Windows: `winget install -e --id OpenJS.NodeJS.LTS` e `winget install -e --id Gyan.FFmpeg`
- Mac: `brew install node ffmpeg` (sem o Homebrew, instale-o antes por https://brew.sh, com o ok da pessoa)
- Linux: pelo gerenciador de pacotes (por exemplo `sudo apt install -y nodejs npm ffmpeg`), conferindo se o Node ficou na versão 20 ou mais nova

Se depois de instalar o comando ainda "não for encontrado", o caminho desta sessão não atualizou. Chame pelo caminho completo (Windows: `& "C:\Program Files\nodejs\node.exe"` e `& "C:\Program Files\nodejs\npx.cmd"`) ou peça para a pessoa fechar e abrir o Claude e colar a mesma linha de novo.

No PowerShell, se o `npx` for barrado por "execução de scripts desabilitada", use `npx.cmd` no lugar.

O navegador que renderiza o vídeo é baixado sozinho na primeira vez. Se o render reclamar dele, rode, dentro de `video/`: `npx --yes hyperframes@0.8.82 browser ensure`

### 3. Levante os números

```
node dados/coleta.mjs dados/meus-numeros.json
```

- Não precisa de plugin nem de configuração. O script lê a pasta do Claude Code (`~/.claude`): os pedidos digitados no terminal e as conversas do terminal e do aplicativo. Grava só contagens.
- Se ele terminar dizendo que não achou pedidos, repasse a explicação. Se a pessoa usa o chat do Claude, ofereça fazer a versão do chat lá (é só colar a mesma linha no chat). Pare.
- Leia `dados/meus-numeros.json` e mostre uma lista curta: pedidos, dias ativos, conversas, horas estimadas, palavras digitadas, recorde num dia, tokens e ações.
- Não abra, não mostre e não envie para lugar nenhum o conteúdo de `~/.claude`. Só o JSON de contagens interessa.

### 4. Três perguntas, de uma vez só (**PERGUNTE**)

1. Qual é o seu @? (vai no fecho do vídeo)
2. O fecho fica só com o seu @, ou com uma chamada do tipo "Comente PALAVRA que eu te mando..."? Se for chamada, qual palavra?
3. O que escrever no balão do "maior pedido"? (uma palavra ou frase curta do jeito da pessoa: o script não guarda o texto dos pedidos)

Enquanto espera a resposta, adiante o passo 5.

### 5. Troque os números do modelo pelos da pessoa (`video/index.html`)

O modelo vem com os números do autor como exemplo. Troque cena por cena:

- **Abertura (p0)**, "Material: N pedidos": `historico.prompts`
- **Tokens (p1)**: `transcripts.tokens_total` (o número grande, em bilhões ou milhões, e o número exato que rola), `transcripts.pct_cache` e `transcripts.tokens_saida`
- **Horas do dia (p3)**: a lista `POR_HORA` vira `historico.por_hora`, e o `501` que divide a altura das barras vira o maior valor dessa lista. A porcentagem é `historico.pedidos_noite_20h_1h` dividido por `historico.prompts`. O pico é a hora com mais pedidos. Se o horário forte da pessoa não for a noite, mude a frase e a faixa destacada (`NOITE_DE` e `NOITE_ATE`) para o período em que ela mais usa
- **Conversas (p4)**: `historico.terminais_abertos` e `historico.terminais_ao_mesmo_tempo.max` (a grade tem 9 janelas: ajuste a quantidade). Se `fontes.usa_mais` for `"aplicativo"`, escreva "conversas abertas" no lugar de "terminais abertos" e "Conversas" no rótulo da figura
- **Tempo (p5)**: `historico.horas_de_uso_estimadas` arredondado para baixo, com "+" na frente. Os dias inteiros são as horas divididas por 24
- **Digitação (p6)**: `historico.palavras_digitadas`. O livro é esse número dividido por 300 palavras por página
- **Recorde (p7)**: `historico.recorde_dia.prompts` (a quantidade de riscos acompanha o número) e `historico.maior_sequencia_dias`
- **Maior pedido (p8)**: `transcripts.maior_prompt.chamadas_api` e `transcripts.maior_prompt.tokens` (a quantidade de pontos acompanha as chamadas). O texto do balão é a resposta da pergunta 3
- **Ações (p9)**: `ferramentas.acoes`, `ferramentas.por_ferramenta.Bash`, `ferramentas.arquivos_distintos_escritos` e `historico.pastas_de_projeto`
- **Fecho (p11)**: o @ da pessoa. Com chamada: troque só a palavra do carimbo. Sem chamada: "Comente" vira "Meu ano", o carimbo vira "2026" e a frase vira "com o Claude." numa linha só

Regras:

- Só entra número que está no JSON. Não invente e não arredonde para cima.
- Nenhum nome de cliente, de projeto ou de pessoa na tela. Nenhuma data.
- Tokens e ações são o mínimo (só o que ainda está guardado no computador) e as horas são estimativa: mantenha esses avisos na tela.
- Número grande sempre preenchido, nunca só em contorno.
- Se `transcripts` vier `null`, tire as cenas p1 e p8. Sempre que uma cena sair, ajuste a lista `PG`, os tempos em `QUANDO` e a duração (`data-duration`).

### 6. Confira antes de renderizar

Dentro de `video/`:

```
npx --yes hyperframes@0.8.82 check
npx --yes hyperframes@0.8.82 snapshot --at 4.3,9,13.8,18.5,23.3,28,32.8,37.5,42.3,47.7 --no-end
```

- Use sempre a versão 0.8.82, como está nos comandos. O modelo foi feito nela, e versão mais nova lista centenas de avisos que não valem para este vídeo.
- O check do modelo original já acusa 3 avisos "content_overlap" (cena dos tokens e das horas) e por isso termina com código de erro. São caixas que se encostam sem os textos se tocarem: pode seguir. Qualquer aviso além desses 3, corrija.
- As telas saem em `video/snapshots/`. Se algum texto estourar ou encostar em outro, corrija antes de mostrar.
- Abra as folhas `contact-sheet-*.jpg` para a pessoa (Windows: `start`, Mac: `open`, Linux: `xdg-open`) e **PERGUNTE** se pode renderizar ou se ela quer algum ajuste.

### 7. Som

A trilha de efeitos segue os tempos do modelo. Se você mudou a ordem, a quantidade ou o tempo das cenas, acerte os mesmos tempos em `som/sintetiza.mjs` e rode, na pasta do kit:

```
node som/sintetiza.mjs video/assets/sfx/retrospectiva-sfx.wav
```

Se a pessoa preferir sem som, tire a linha `<audio>` do `video/index.html`.

### 8. Renderize

Dentro de `video/`:

```
npx --yes hyperframes@0.8.82 render -o ../minha-retrospectiva.mp4 -f 30
```

Leva um ou dois minutos. Confira que o arquivo existe e diga o caminho completo, a duração e o tamanho.

### 9. Entregue

Diga onde está o vídeo e lembre a pessoa de conferir antes de postar: nenhum nome de cliente, de projeto ou de pessoa na tela; nenhuma data; o @ escrito certo; o vídeo visto no celular do começo ao fim. Se ela postar, pode marcar o @santoosaraujo.

Por último, ofereça (só com o ok dela) pôr `"cleanupPeriodDays": 400` no `~/.claude/settings.json`: o Claude Code apaga as conversas do terminal com mais de 30 dias, e assim a retrospectiva do ano que vem sai completa.

## No chat

### 1. Avise e siga

Diga em duas linhas: aqui no chat você não enxerga o computador da pessoa, então vai fazer a versão do chat, em cartões no tamanho de story, com as conversas do ano. Se ela usa o Claude Code, colar a mesma linha no terminal ou na aba Code do aplicativo dá o vídeo completo. Siga sem esperar resposta.

### 2. Levante as conversas do ano

Use a ferramenta de conversas anteriores deste chat: a que lista as conversas recentes (por exemplo `recent_chats`). A de busca (por exemplo `conversation_search`) ajuda a confirmar assuntos.

- Liste as conversas do ano corrente, 20 por vez, da mais nova para a mais antiga. Cada lote volta no tempo a partir da data da conversa mais antiga do lote anterior, até chegar a 1º de janeiro ou até acabar.
- De cada conversa, anote só a data e a hora (no fuso da pessoa; no Brasil, em geral, UTC−3) e o título.
- Se passar de 30 lotes, pare, use o que achou e marque `mais_que: true`.
- Se você não tem essa ferramenta, explique que é preciso ligar, nas configurações do Claude, a opção de consultar as conversas anteriores (fica na parte de memória) e depois colar a mesma linha numa conversa nova. Pare.

### 3. Conte

Só com o que você anotou. Não invente número.

- `conversas`: quantas
- `por_mes`: 12 números, de janeiro a dezembro
- `por_dia_semana`: 7 números, de domingo a sábado
- `por_hora`: 24 números, de 0h a 23h (`null` se as datas não tiverem hora)
- `maior_sequencia`: o maior número de dias seguidos com conversa
- `recorde_dia`: o maior número de conversas num mesmo dia
- `assuntos`: até 5, curtos (de 1 a 3 palavras), do que mais aparece nos títulos para o que menos aparece
- `curiosa`: o título mais divertido ou inesperado do ano, como está

### 4. Três perguntas, de uma vez só (**PERGUNTE**)

1. Qual é o seu @?
2. O fecho tem a chamada "Comente PALAVRA que eu te mando como fazer a sua"? Se tiver, qual palavra? Ou fica só com o @?
3. Pode mostrar estes assuntos e este título? (liste os dois) Se algum tiver nome de cliente, de pessoa ou algo pessoal, troque ou tire.

### 5. Monte os cartões

Baixe o modelo: https://raw.githubusercontent.com/santoosaraujo/retrospectiva-claude/main/chat/retrospectiva-chat.html

Troque só o bloco `const DADOS = { ... };` (entre as linhas "TROQUE SÓ ESTE BLOCO" e a linha de iguais) pelos números da pessoa, com `exemplo: false`, o @ e a palavra que ela respondeu (`palavra: ""` deixa o fecho só com o @). Não mude mais nada. Publique o arquivo inteiro como um artifact HTML.

Se não conseguir baixar o modelo, monte cartões de 1080×1920 com a mesma ideia: papel creme quadriculado (`#efe9dc`), azul (`#2440e0`) e preto (`#131312`), fonte Plus Jakarta Sans em peso 800, um número grande por cartão, na ordem abertura, conversas, horário, dia da semana, sequência, assuntos, a mais curiosa e o fecho com o @.

### 6. Entregue

Explique em poucas linhas: abra o artifact em tela cheia; cada cartão fica 5 segundos; toque à direita para avançar e à esquerda para voltar; a barra de espaço pausa. Para postar, tire print de cada cartão (já estão no tamanho de story) ou grave a tela. Antes de postar, confira: nenhum nome de cliente ou de pessoa, e o @ escrito certo. Se ela postar, pode marcar o @santoosaraujo.

---

## Segurança

- `dados/coleta.mjs` lê a pasta do Claude Code neste computador (`~/.claude`: o histórico de pedidos e as conversas) e grava só contagens em `dados/meus-numeros.json`. Não acessa a internet. Não guarda texto de pedido nem nome de projeto.
- `som/sintetiza.mjs` gera a trilha de efeitos (um arquivo WAV) a partir de números escritos nele. Não lê nada do computador.
- `video/index.html` é o modelo do vídeo: uma página HTML animada. O render usa o HyperFrames (pacote `hyperframes` do npm, versão 0.8.82, de código aberto, da HeyGen), que baixa um Chrome próprio na primeira vez.
- `chat/retrospectiva-chat.html` é o modelo dos cartões da versão do chat.
- O kit não pede senha, chave nem login, e não instala nada sem perguntar.

## O que é estimativa

- **Tokens e ações** são o mínimo: só conta o que ainda está guardado no computador. O Claude Code apaga as conversas do terminal com mais de 30 dias, a não ser que você mude essa configuração.
- **Horas**: pedidos a menos de 2 horas um do outro contam como tempo corrido.
- **Conversas ao mesmo tempo**: conversas diferentes que receberam pedido na mesma meia hora.
- **Palavras digitadas**: texto colado não conta. Num pedido tirado da conversa (aplicativo), contam no máximo 300 palavras.
- **Versão do chat**: a data de cada conversa é a da última mensagem dela, e só entra o que a ferramenta de conversas anteriores devolve.

## Licenças

- Fonte Plus Jakarta Sans: SIL Open Font License 1.1, em [`video/assets/fonts/OFL.txt`](video/assets/fonts/OFL.txt).
- O modelo, os scripts e a trilha de efeitos são do autor: pode usar e adaptar no seu vídeo.
- Claude e Claude Code são marcas da Anthropic. Este material é independente, sem vínculo com a Anthropic.
