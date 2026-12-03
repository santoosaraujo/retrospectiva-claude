// Trilha de efeitos da retrospectiva, sintetizada (nada de arquivo de terceiros).
// Uso: node sintetiza.mjs <saida.wav>
// Ideia: cada cena tem um som próprio ligado ao que se vê, e a nota em que cada número
// assenta sobe uma escala pentatônica de cena em cena, até o acorde do fecho.
// Os tempos vêm de video/index.html (QUANDO e K). Mudou lá, mude aqui e rode:
//   node som/sintetiza.mjs video/assets/sfx/retrospectiva-sfx.wav
import fs from 'node:fs';

const saida = process.argv[2];
if (!saida) { console.error('uso: node sintetiza.mjs <saida.wav>'); process.exit(2); }

const SR = 48000, DUR = 48;
const N = SR * DUR;
const L = new Float32Array(N), R = new Float32Array(N);
const K = 1.45;
const QUANDO = { 0: 0, 1: 4.6, 3: 9.35, 4: 14.1, 5: 18.85, 6: 23.6, 7: 28.35, 8: 33.1, 9: 37.85, 11: 42.6 };
const Q = (n, x) => QUANDO[n] + K * x;

// Aleatório com semente: o arquivo sai igual toda vez.
let semente = 20261202;
const rnd = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 4294967296; };

function soma(i, v, pan) { if (i < 0 || i >= N) return; L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); }

// Nota de madeira (marimba): fundamental + um parcial agudo que morre rápido.
function nota(t0, f, vol = 0.22, cauda = 0.22, pan = 0) {
  const n = Math.floor(SR * Math.min(2.2, cauda * 7)), i0 = Math.floor(t0 * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, ataque = Math.min(1, t / 0.004);
    const v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / cauda) + 0.35 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t / (cauda * 0.18));
    soma(i0 + i, v * vol * ataque, pan);
  }
}
// Bipe de terminal: onda quase quadrada, curtinho.
function bipe(t0, f, vol = 0.08, dur = 0.07, pan = 0) {
  const n = Math.floor(SR * dur), i0 = Math.floor(t0 * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.003) * Math.min(1, (dur - t) / 0.02);
    const s = Math.sin(2 * Math.PI * f * t);
    soma(i0 + i, Math.tanh(s * 3) * 0.6 * vol * env, pan);
  }
}
// Tique seco (contador, relógio, lápis): estalo de ruído com um tom por cima.
function tique(t0, f, vol = 0.06, dur = 0.018, pan = 0) {
  const n = Math.floor(SR * dur), i0 = Math.floor(t0 * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.exp(-t / (dur * 0.3));
    soma(i0 + i, (Math.sin(2 * Math.PI * f * t) * 0.7 + (rnd() * 2 - 1) * 0.5) * vol * env, pan);
  }
}
// Papel deslizando: ruído filtrado cujo brilho sobe (ou desce) ao longo do gesto.
function papel(t0, dur, vol = 0.16, sobe = true, pan = 0) {
  const n = Math.floor(SR * dur), i0 = Math.floor(t0 * SR);
  let lp = 0, hp = 0, ant = 0;
  for (let i = 0; i < n; i++) {
    const p = i / n, env = Math.pow(Math.sin(Math.PI * p), 1.6);
    const corte = sobe ? 0.03 + 0.42 * p * p : 0.45 - 0.4 * p;
    const x = rnd() * 2 - 1;
    lp += corte * (x - lp);
    hp = 0.985 * (hp + lp - ant); ant = lp;
    soma(i0 + i, hp * vol * env * 2.2, pan + (sobe ? -0.3 + 0.6 * p : 0.3 - 0.6 * p));
  }
}
// Varredura suave (barra enchendo, aro fechando).
function varre(t0, dur, f0, f1, vol = 0.05, pan = 0) {
  const n = Math.floor(SR * dur), i0 = Math.floor(t0 * SR);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const p = i / n, f = f0 * Math.pow(f1 / f0, p), env = Math.sin(Math.PI * Math.min(1, p * 1.1)) ** 0.8;
    fase += (2 * Math.PI * f) / SR;
    soma(i0 + i, (Math.sin(fase) + 0.3 * Math.sin(2 * fase)) * vol * env, pan);
  }
}
// Batida grave de carimbo: seno que cai de tom + estalo.
function carimbo(t0, vol = 0.5) {
  const n = Math.floor(SR * 0.5), i0 = Math.floor(t0 * SR);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = 46 + 90 * Math.exp(-t / 0.035);
    fase += (2 * Math.PI * f) / SR;
    const estalo = t < 0.02 ? (rnd() * 2 - 1) * (1 - t / 0.02) * 0.6 : 0;
    soma(i0 + i, (Math.sin(fase) * Math.exp(-t / 0.13) + estalo) * vol, 0);
  }
}
// Balão que estoura para dentro: tom que cai rápido.
function bolha(t0, vol = 0.2) {
  const n = Math.floor(SR * 0.16), i0 = Math.floor(t0 * SR);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = 240 + 620 * Math.exp(-t / 0.03);
    fase += (2 * Math.PI * f) / SR;
    soma(i0 + i, Math.sin(fase) * Math.exp(-t / 0.05) * vol * Math.min(1, t / 0.002), 0);
  }
}
// Contador rolando: tiques que aceleram de tom até o número assentar na nota da cena.
function contador(t0, dur, fNota, pan = 0) {
  const passos = Math.max(8, Math.round(dur * 20));
  for (let k = 0; k < passos; k++) {
    const p = k / passos;
    // os tiques rareiam no fim, como a roda freando
    const t = t0 + dur * (1 - Math.pow(1 - p, 1.8));
    tique(t, 500 + 1500 * p, 0.045 + 0.02 * p, 0.016, pan + (rnd() - 0.5) * 0.3);
  }
  nota(t0 + dur + 0.02, fNota, 0.24, 0.3, pan);
  nota(t0 + dur + 0.02, fNota / 2, 0.1, 0.25, pan);
}

// Pentatônica de dó.
const DO4 = 261.63, RE4 = 293.66, MI4 = 329.63, SOL4 = 392.0, LA4 = 440.0;
const ESCALA = [DO4, RE4, MI4, SOL4, LA4, DO4 * 2, RE4 * 2, MI4 * 2, SOL4 * 2, LA4 * 2, DO4 * 4, RE4 * 4, MI4 * 4];
const grau = (n) => ESCALA[Math.max(0, Math.min(ESCALA.length - 1, n))];

// Troca de folha: alterna a direção e o tamanho do gesto para não soar igual.
[1, 3, 4, 5, 6, 7, 8, 9, 11].forEach((n, i) => {
  papel(QUANDO[n] - 0.5, 0.78 + (i % 3) * 0.06, 0.15, i % 2 === 0, i % 2 ? 0.15 : -0.15);
});

// 0 · Abertura: três notas graves sobem com as três linhas do título.
[0, 0.224, 0.448].forEach((t, i) => nota(t + 0.05, [DO4 / 2, MI4 / 2, SOL4 / 2][i], 0.26, 0.35, -0.2 + i * 0.2));
papel(0, 0.7, 0.07, true);
tique(1.45, 1200, 0.06); tique(1.9, 1500, 0.05);
papel(1.9, 0.5, 0.1, true);
[2.3, 2.5, 2.7].forEach((t, i) => tique(t + 0.05, 1800 + i * 200, 0.04));
carimbo(2.98, 0.3); nota(3.02, grau(5), 0.14, 0.4);

// 1 · Tokens (dó)
let T = QUANDO[1];
nota(T + 0.2, DO4 / 2, 0.28, 0.4); nota(T + 0.5, SOL4 / 2, 0.2, 0.35);
contador(Q(1, 0.9), 2.05, grau(5));
varre(Q(1, 1.6), 1.2, 180, 520, 0.04);

// 3 · Horas (ré): as 24 barras sobem em glissando; a noite acende em cinco notas.
contador(Q(3, 0.1), 1.3, grau(6));
for (let i = 0; i < 24; i++) bipe(Q(3, 0.75) + i * 0.031, 220 * Math.pow(2, i / 14), 0.035, 0.04, -0.6 + (i / 23) * 1.2);
for (let i = 0; i < 5; i++) nota(Q(3, 1.75) + i * 0.126, grau(5 + i), 0.16, 0.2, 0.2 + i * 0.1);
tique(Q(3, 2.25), 2400, 0.07); nota(Q(3, 2.25) + 0.03, grau(11), 0.1, 0.25, 0.4);

// 4 · Terminais (mi): cada janela é um bipe de terminal, subindo a escala; a nona fecha em duas notas.
contador(Q(4, 0.1), 1.2, grau(7));
for (let j = 0; j < 9; j++) bipe(Q(4, 0.85) + j * 0.2, grau(j) * 2, 0.085, 0.075, -0.5 + (j % 3) * 0.5);
nota(Q(4, 2.3), grau(8), 0.2, 0.25); nota(Q(4, 2.3) + 0.11, grau(10), 0.22, 0.4);

// 5 · Tempo (sol): catraca dos 60 tracinhos, o aro fechando e um tique-taque de relógio.
for (let i = 0; i < 60; i++) tique(Q(5, 0.15) + i * 0.02, 2600 + (i % 5 === 0 ? 900 : 0), i % 5 === 0 ? 0.05 : 0.025, 0.012, Math.sin((i / 60) * 2 * Math.PI) * 0.6);
varre(Q(5, 0.3), 1.7, 140, 420, 0.045);
contador(Q(5, 0.45), 1.45, grau(8));
for (let i = 0; i < 4; i++) { tique(Q(5, 1.9) + i * 0.5, 900, 0.07, 0.03, -0.2); tique(Q(5, 1.9) + i * 0.5 + 0.25, 650, 0.055, 0.03, 0.2); }

// 6 · Digitação (lá): máquina de escrever, linha a linha, com a campainha no fim de cada parágrafo.
T = QUANDO[6];
nota(T + 0.25, LA4 / 2, 0.26, 0.4); nota(T + 0.7, grau(9), 0.2, 0.3);
[0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15, 16].forEach((linha, n) => {
  const t0 = Q(6, 0.7) + n * 0.154;
  const teclas = 5 + Math.floor(rnd() * 3);
  for (let k = 0; k < teclas; k++) tique(t0 + k * 0.024 + rnd() * 0.006, 1400 + rnd() * 1800, 0.05, 0.014, -0.5 + (k / teclas));
  if (linha === 5 || linha === 13) nota(t0 + 0.2, grau(12), 0.09, 0.35, 0.6);
});
bolha(Q(6, 2.0), 0.14);

// 7 · Recorde (dó agudo): 107 riscos de lápis; a cada cinco, o risco atravessado é mais comprido.
contador(Q(7, 0.1), 1.2, grau(10));
let marca = 0;
for (let g = 0; g < 22; g++) {
  const n = g < 21 ? 5 : 2;
  for (let k = 0; k < n; k++, marca++) {
    const t = Q(7, 0.75) + marca * 0.02;
    if (k === 4) papel(t, 0.07, 0.12, true, 0.3); else tique(t, 3000 + rnd() * 1500, 0.035, 0.012, -0.6 + (g % 7) * 0.2);
  }
}
nota(Q(7, 2.1) + 0.1, grau(7), 0.14, 0.3); nota(Q(7, 2.1) + 0.2, grau(8), 0.14, 0.3);

// 8 · O maior pedido (ré agudo): o balão, e as 1.404 chamadas como uma chuva fina que engrossa.
T = QUANDO[8];
bolha(Q(8, 0.15), 0.26);
tique(Q(8, 0.6), 1000, 0.07, 0.03);
contador(Q(8, 0.8), 1.4, grau(11));
for (let i = 0; i < 260; i++) {
  const p = i / 260;
  tique(Q(8, 1.1) + 2.25 * Math.sqrt(p) + rnd() * 0.02, 3200 + rnd() * 3800, 0.012 + 0.02 * p, 0.008, rnd() * 1.6 - 0.8);
}

// 9 · Ações (mi agudo): cada linha da lista entra com sua nota e a barra enchendo.
contador(Q(9, 0.1), 1.45, grau(12));
for (let n = 0; n < 3; n++) { nota(Q(9, 0.9) + n * 0.32, grau(7 + n * 2), 0.17, 0.28, -0.3 + n * 0.3); varre(Q(9, 1.05) + n * 0.308, 0.7, 240, 240 + 400 / (n + 1), 0.03); }

// 11 · Fecho: carimbo grave, o risco, e o acorde aberto em arpejo no @.
T = QUANDO[11];
nota(T + 0.25, SOL4 / 2, 0.24, 0.35);
carimbo(Q(11, 0.45) + 0.3, 0.55);
papel(Q(11, 1.4), 0.5, 0.1, true);
[grau(5), grau(7), grau(8), grau(10), grau(11)].forEach((f, i) => nota(Q(11, 1.7) + 0.25 + i * 0.09, f, 0.2, 0.7, -0.4 + i * 0.2));
nota(Q(11, 1.7) + 0.25, DO4 / 2, 0.22, 0.9);
carimbo(Q(11, 2.0) + 0.12, 0.22); nota(Q(11, 2.0) + 0.15, grau(12), 0.1, 0.6, 0.5);

// Teto suave e nível final: pico em −3 dB.
let pico = 0;
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.4); R[i] = Math.tanh(R[i] * 1.4); pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i])); }
const ganho = Math.pow(10, -3 / 20) / pico;
const pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28);
pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * ganho)) * 32767), 44 + i * 4);
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * ganho)) * 32767), 46 + i * 4);
}
fs.writeFileSync(saida, pcm);
console.log('ok: ' + saida + ' · ' + DUR + ' s · pico antes do ajuste ' + pico.toFixed(3));
