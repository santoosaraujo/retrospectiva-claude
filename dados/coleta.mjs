// Levanta os números da "retrospectiva com Claude" de UMA máquina.
// Uso: node coleta.mjs <saida.json>
//
// Fontes (usa as que existirem; não precisa de plugin nenhum):
//   history.jsonl          pedidos digitados no terminal (guarda o ano todo)
//   projects/**/*.jsonl    conversas do terminal, do aplicativo desktop e das extensões
// As duas ficam na pasta do Claude Code: ~/.claude, ou a de CLAUDE_CONFIG_DIR.
// Quem só usa o aplicativo desktop não tem o history.jsonl: os pedidos saem das conversas.
//
// Não grava texto de pedido nem nome de projeto na saída: só contagens. Nada sai do computador.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const saida = process.argv[2];
if (!saida) { console.error('uso: node coleta.mjs <saida.json>'); process.exit(2); }

const claude = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const p2 = (n) => String(n).padStart(2, '0');
// Data e hora no fuso do próprio computador, no formato AAAA-MM-DDTHH:MM.
const local = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
const contar = (lista, chave) => {
  const m = {};
  for (const item of lista) { const k = chave(item); m[k] = (m[k] || 0) + 1; }
  return m;
};

// ---------- pedidos digitados no terminal (history.jsonl) ----------
const pedidosTerminal = [];
const arqHistorico = path.join(claude, 'history.jsonl');
if (fs.existsSync(arqHistorico)) {
  for (const l of fs.readFileSync(arqHistorico, 'utf8').split('\n')) {
    if (!l) continue;
    try {
      const r = JSON.parse(l);
      if (r.timestamp) {
        pedidosTerminal.push({
          ts: r.timestamp, sessao: String(r.sessionId || ''), texto: String(r.display || ''),
          pasta: String(r.project || ''), colagens: Object.keys(r.pastedContents || {}).length,
        });
      }
    } catch { /* linha quebrada */ }
  }
}

// ---------- conversas (projects/**/*.jsonl): pedidos, tokens e ações ----------
// O que se sabe do formato:
//  - uma resposta da API vira VÁRIAS linhas "assistant" (uma por bloco) com o mesmo requestId;
//    só a última traz os tokens de saída finais. Conta-se uma vez por requestId, com o maior valor;
//  - conversa retomada copia o histórico para outro arquivo: cada linha (uuid) conta uma vez;
//  - linha "user" também é resultado de ferramenta, aviso do sistema, resumo de compactação.
//    Pedido de verdade: não é meta, não é resumo, não é de subagente, e o texto não é aviso;
//  - subagente fica em <conversa>/subagents/agent-<id>.jsonl e é somado ao pedido que o disparou.
const raiz = path.join(claude, 'projects');
const arquivos = [];
(function andar(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) andar(p); else if (e.name.endsWith('.jsonl')) arquivos.push(p);
  }
})(raiz);
const ehSubagente = (p) => p.split(path.sep).includes('subagents');
arquivos.sort((a, b) => ehSubagente(a) - ehSubagente(b)); // conversas principais antes dos subagentes

const NAO_E_PEDIDO = /^\s*(<task-notification|<scheduled-wakeup|<background-task|<bash-stdout|<bash-stderr|<local-command-stdout|<local-command-stderr|<system-reminder|\[Request interrupted|Caveat:)/;
// Texto do pedido para contar palavras: comando de barra vira "/comando", "!" vira o comando, e o que foi colado sai.
const limpar = (t) => {
  const comando = /<command-(?:name|message)>\/?([^<]+)<\/command-/.exec(t);
  if (comando) return '/' + comando[1].trim();
  const bash = /<bash-input>([\s\S]*?)<\/bash-input>/.exec(t);
  if (bash) return '! ' + bash[1].trim();
  return t.replace(/<pasted[\s\S]*?<\/pasted[^>]*>/g, ' ').trim();
};

const linhasVistas = new Set();
const chamadasVistas = new Set();
const acoesVistas = new Set();
const pedidosConversa = [];
const porPedido = new Map();      // pedido -> { chamadas, tokens } (com os subagentes que ele disparou)
const pedidoDaAcao = new Map();   // id da ação -> pedido
const pedidoDoAgente = new Map(); // id do subagente -> pedido
const uso = { entrada: 0, cacheLido: 0, cacheGravado: 0, saida: 0, chamadas: 0 };
const porFerramenta = {};
const escritos = new Set();
const origem = {};
let conversas = 0, subagentes = 0, primeiro = null, ultimo = null;

if (arquivos.length) {
  const mb = arquivos.reduce((n, a) => n + fs.statSync(a).size, 0) / 1e6;
  console.error(`lendo ${arquivos.length} arquivos de conversa (${Math.round(mb)} MB); pode levar um ou dois minutos...`);
}
for (const arq of arquivos) {
  const sub = ehSubagente(arq);
  const partes = arq.split(path.sep);
  const sessaoDoArquivo = sub ? partes[partes.indexOf('subagents') - 1] : path.basename(arq, '.jsonl');
  let pedidoAtual = sub ? (pedidoDoAgente.get(path.basename(arq, '.jsonl').replace(/^agent-/, '')) || null) : null;
  const chamadas = new Map();
  let teve = false, entrada = null;
  const rl = readline.createInterface({ input: fs.createReadStream(arq, 'utf8'), crlfDelay: Infinity });
  for await (const linha of rl) {
    // Só interpreta o que importa: resposta do Claude, pedido, e resultado de subagente.
    const resposta = linha.includes('"type":"assistant"');
    if (!resposta) {
      if (!linha.includes('"type":"user"')) continue;
      if (linha.includes('"tool_result"') && !linha.includes('"agentId"')) continue;
    }
    let e; try { e = JSON.parse(linha); } catch { continue; }
    if (e.uuid) { if (linhasVistas.has(e.uuid)) continue; linhasVistas.add(e.uuid); }
    teve = true;
    entrada = entrada || e.entrypoint || null;
    const ts = Date.parse(e.timestamp);

    if (e.type === 'user') {
      const c = e.message?.content;
      const resultado = e.toolUseResult;
      if (resultado && typeof resultado === 'object' && resultado.agentId) {
        const bloco = Array.isArray(c) ? c.find((b) => b?.type === 'tool_result') : null;
        const pedido = (bloco && pedidoDaAcao.get(bloco.tool_use_id)) || pedidoAtual;
        if (pedido) pedidoDoAgente.set(String(resultado.agentId), pedido);
      }
      if (sub || e.isSidechain || e.isMeta || e.isCompactSummary || !Number.isFinite(ts)) continue;
      let texto = null;
      if (typeof c === 'string') texto = c;
      else if (Array.isArray(c) && c[0]?.type === 'text') texto = c[0].text || '';
      if (texto === null || NAO_E_PEDIDO.test(texto)) continue;
      pedidoAtual = e.uuid || `${sessaoDoArquivo}:${e.timestamp}`;
      porPedido.set(pedidoAtual, { chamadas: 0, tokens: 0 });
      pedidosConversa.push({
        ts, sessao: String(e.sessionId || sessaoDoArquivo), texto: limpar(texto), pasta: String(e.cwd || ''),
        colagens: /<pasted/.test(texto) ? 1 : 0, daConversa: true,
      });
      continue;
    }

    if (e.type !== 'assistant') continue;
    const msg = e.message || {};
    if (Array.isArray(msg.content)) {
      for (const b of msg.content) {
        if (b?.type !== 'tool_use' || !b.id) continue;
        if (pedidoAtual) pedidoDaAcao.set(b.id, pedidoAtual);
        if (acoesVistas.has(b.id)) continue;
        acoesVistas.add(b.id);
        const nome = String(b.name || '').startsWith('mcp__') ? 'MCP' : b.name;
        porFerramenta[nome] = (porFerramenta[nome] || 0) + 1;
        if ((b.name === 'Edit' || b.name === 'Write') && b.input?.file_path) escritos.add(String(b.input.file_path).toLowerCase());
      }
    }
    if (!msg.usage || msg.model === '<synthetic>') continue;
    if (Number.isFinite(ts)) { if (primeiro === null || ts < primeiro) primeiro = ts; if (ultimo === null || ts > ultimo) ultimo = ts; }
    const chave = e.requestId
      || (msg.id && String(msg.id).startsWith('msg_0') && String(msg.id).length > 10 ? msg.id : null)
      || `${arq}:${e.uuid || ''}`;
    const anterior = chamadas.get(chave);
    if (!anterior || (msg.usage.output_tokens || 0) >= (anterior.uso.output_tokens || 0)) {
      chamadas.set(chave, { uso: msg.usage, pedido: anterior ? anterior.pedido : pedidoAtual });
    }
  }
  for (const [chave, { uso: u, pedido }] of chamadas) {
    if (chamadasVistas.has(chave)) continue;
    chamadasVistas.add(chave);
    const ent = u.input_tokens || 0, lido = u.cache_read_input_tokens || 0, gravado = u.cache_creation_input_tokens || 0, sai = u.output_tokens || 0;
    uso.entrada += ent; uso.cacheLido += lido; uso.cacheGravado += gravado; uso.saida += sai; uso.chamadas++;
    const r = pedido && porPedido.get(pedido);
    if (r) { r.chamadas++; r.tokens += ent + lido + gravado + sai; }
  }
  if (teve) {
    if (sub) subagentes++;
    else { conversas++; const o = entrada || 'desconhecida'; origem[o] = (origem[o] || 0) + 1; }
  }
}

// ---------- junta as duas fontes ----------
// Por conversa, vale a fonte que guardou mais pedidos: o terminal grava tudo no history.jsonl,
// o aplicativo desktop só na conversa. Assim nada conta em dobro.
const agrupar = (lista) => {
  const m = new Map();
  for (const p of lista) { if (!m.has(p.sessao)) m.set(p.sessao, []); m.get(p.sessao).push(p); }
  return m;
};
const doTerminal = agrupar(pedidosTerminal), daConversa = agrupar(pedidosConversa);
const prompts = [];
let usadosDoTerminal = 0, usadosDaConversa = 0;
for (const s of new Set([...doTerminal.keys(), ...daConversa.keys()])) {
  const a = doTerminal.get(s) || [], b = daConversa.get(s) || [];
  if (b.length > a.length) { prompts.push(...b); usadosDaConversa += b.length; } else { prompts.push(...a); usadosDoTerminal += a.length; }
}
prompts.sort((x, y) => x.ts - y.ts);
if (!prompts.length) {
  console.error(`Não achei pedidos do Claude Code neste computador (procurei em ${claude}).`);
  console.error('Rode num computador onde você já usa o Claude Code, numa sessão LOCAL (sessão na nuvem não enxerga o seu histórico).');
  process.exit(3);
}

const porDia = contar(prompts, (r) => local(r.ts).slice(0, 10));
const dias = Object.keys(porDia).sort();
let sequencia = 0, maiorSequencia = 0, anterior = null;
for (const d of dias) {
  const hoje = Date.parse(d + 'T00:00:00Z');
  sequencia = anterior !== null && hoje - anterior === 86400e3 ? sequencia + 1 : 1;
  maiorSequencia = Math.max(maiorSequencia, sequencia);
  anterior = hoje;
}
const recorde = Object.entries(porDia).sort((a, b) => b[1] - a[1])[0];
const porHora = contar(prompts, (r) => local(r.ts).slice(11, 13));
const horas = Array.from({ length: 24 }, (_, h) => porHora[p2(h)] || 0);
const diasSemana = Array.from({ length: 7 }, () => 0); // 0 = domingo
for (const r of prompts) diasSemana[new Date(r.ts).getDay()]++;
const projetos = new Set(prompts.map((r) => r.pasta.toLowerCase()).filter(Boolean));

// Conversas abertas: no terminal, cada uma é um terminal; no aplicativo, uma conversa.
const sessoes = new Set(prompts.map((r) => r.sessao));
// Ao mesmo tempo: conversas diferentes que receberam pedido dentro da mesma janela de 30 min.
const JANELA = 30 * 60e3;
let simultaneos = 0, simultaneosEm = null, a = 0;
for (let b = 0; b < prompts.length; b++) {
  while (prompts[b].ts - prompts[a].ts > JANELA) a++;
  const vivos = new Set();
  for (let i = a; i <= b; i++) vivos.add(prompts[i].sessao);
  if (vivos.size > simultaneos) { simultaneos = vivos.size; simultaneosEm = local(prompts[b].ts); }
}
// Horas de uso (estimativa, relógio): pedidos a menos de 2 h um do outro contam como tempo corrido,
// porque um pedido só costuma deixar o Claude trabalhando por muito tempo. Conversas em paralelo não
// contam em dobro. Cada bloco isolado soma 5 min do último pedido.
const JANELA_USO = 120 * 60e3;
let usoMs = 0, blocos = 0;
for (let i = 0; i < prompts.length; i++) {
  const salto = i ? prompts[i].ts - prompts[i - 1].ts : Infinity;
  if (salto <= JANELA_USO) usoMs += salto; else { blocos++; usoMs += 5 * 60e3; }
}
// Dia mais longo: do primeiro ao último pedido do mesmo dia.
const extremos = {};
for (const r of prompts) {
  const d = local(r.ts).slice(0, 10);
  const e = extremos[d] || (extremos[d] = { ini: r.ts, fim: r.ts });
  e.fim = r.ts;
}
const diaLongo = Object.entries(extremos).map(([d, e]) => [d, (e.fim - e.ini) / 3600e3]).sort((x, y) => y[1] - x[1])[0];
// Palavras digitadas. No history.jsonl o texto colado já vem resumido; na conversa ele vem inteiro,
// então um pedido tirado da conversa conta no máximo 300 palavras (mais que isso quase sempre é colagem).
const palavrasDe = (r) => {
  const n = r.texto.trim() ? r.texto.trim().split(/\s+/).length : 0;
  return r.daConversa ? Math.min(n, 300) : n;
};
const palavras = prompts.reduce((n, r) => n + palavrasDe(r), 0);
const comandos = contar(prompts.map((r) => r.texto).filter((t) => /^\/[a-z]/i.test(t)), (t) => t.split(/\s/)[0].toLowerCase());
const meses = contar(prompts, (r) => local(r.ts).slice(0, 7));
const mesCampeao = Object.entries(meses).sort((x, y) => y[1] - x[1])[0];
const horaDe = (r) => Number(local(r.ts).slice(11, 13));
const noite = prompts.filter((r) => horaDe(r) >= 20 || horaDe(r) < 1).length;
const madrugada = prompts.filter((r) => horaDe(r) >= 1 && horaDe(r) < 6).length;

const historico = {
  terminais_abertos: sessoes.size,
  terminais_ao_mesmo_tempo: { max: simultaneos, em: simultaneosEm },
  horas_de_uso_estimadas: Math.round(usoMs / 360e3) / 10,
  blocos_de_uso: blocos,
  dia_mais_longo: { data: diaLongo[0], horas: Math.round(diaLongo[1] * 10) / 10 },
  palavras_digitadas: palavras,
  colagens: prompts.reduce((n, r) => n + r.colagens, 0),
  comandos_barra: Object.fromEntries(Object.entries(comandos).sort((x, y) => y[1] - x[1]).slice(0, 12)),
  mes_campeao: { mes: mesCampeao[0], prompts: mesCampeao[1] },
  pedidos_noite_20h_1h: noite,
  pedidos_madrugada_1h_6h: madrugada,
  media_por_dia_ativo: Math.round((prompts.length / dias.length) * 10) / 10,
  prompts: prompts.length,
  primeiro: local(prompts[0].ts).slice(0, 10),
  ultimo: local(prompts.at(-1).ts).slice(0, 10),
  dias_ativos: dias.length,
  maior_sequencia_dias: maiorSequencia,
  recorde_dia: { data: recorde[0], prompts: recorde[1] },
  por_mes: meses,
  por_dia: porDia,
  por_hora: horas,
  por_dia_semana: diasSemana,
  pastas_de_projeto: projetos.size,
};

// ---------- tokens e maior pedido ----------
let transcripts = null;
if (uso.chamadas) {
  const entradaTotal = uso.entrada + uso.cacheLido + uso.cacheGravado;
  const maior = [...porPedido.values()].sort((x, y) => y.tokens - x.tokens)[0];
  transcripts = {
    de: local(primeiro).slice(0, 10),
    ate: local(ultimo).slice(0, 10),
    sessoes: conversas,
    chamadas_api: uso.chamadas,
    tokens_entrada: entradaTotal,
    tokens_saida: uso.saida,
    tokens_total: entradaTotal + uso.saida,
    pct_cache: entradaTotal ? Math.round((uso.cacheLido / entradaTotal) * 1000) / 10 : 0,
    subagentes,
    maior_prompt: maior && maior.chamadas ? { chamadas_api: maior.chamadas, tokens: maior.tokens } : null,
  };
}

const ferramentas = {
  arquivos_de_transcript: arquivos.length,
  acoes: acoesVistas.size,
  por_ferramenta: Object.fromEntries(Object.entries(porFerramenta).sort((x, y) => y[1] - x[1]).slice(0, 15)),
  arquivos_distintos_escritos: escritos.size,
};

// De onde saíram os números (para saber se a cena fala em "terminais" ou em "conversas").
const fontes = {
  pedidos_do_terminal: usadosDoTerminal,
  pedidos_das_conversas: usadosDaConversa,
  conversas_por_origem: origem, // cli = terminal; claude-desktop = aplicativo
  usa_mais: usadosDaConversa > usadosDoTerminal ? 'aplicativo' : 'terminal',
};

const resultado = { gerado_em: new Date().toISOString(), fontes, historico, transcripts, ferramentas };
fs.writeFileSync(saida, JSON.stringify(resultado, null, 2));
console.log(`ok: ${saida}`);
console.log(`pedidos ${historico.prompts} · ${historico.primeiro} a ${historico.ultimo} · ${historico.dias_ativos} dias ativos · ${fontes.pedidos_do_terminal} do terminal e ${fontes.pedidos_das_conversas} das conversas`);
console.log(transcripts
  ? `tokens ${transcripts.tokens_total} · ${transcripts.sessoes} conversas · ${ferramentas.acoes} ações`
  : 'tokens: nenhuma conversa guardada neste computador (as cenas de tokens e do maior pedido saem do vídeo)');
