// タイマーの効果音(WAV)を生成する。Android 版 TimerSoundPlayer.kt の正弦波合成を移植したもの。
// 外部アセットを落とさず、依存も増やさずに同じ音を作るため、ビルド前に一度だけ実行して
// assets/sounds/*.wav を生成する(生成物はコミット対象。音を変えたいときだけ再実行する)。
//
//   node gen-sounds.js
//
// 生成物: assets/sounds/countdown.wav / work_end.wav / break_end.wav / finished.wav
const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 44100;
const BYTES_PER_SAMPLE = 2; // 16bit モノラル
const AMPLITUDE = 0.6;

/**
 * 正弦波1音の PCM(Int16 配列)を生成。クリック音を防ぐため短いアタック/リリース包絡を付ける。
 * Kotlin 版と同じく整数除算で count / attack / release を求める。
 */
function tone(freqHz, durationMs, fadeOut = false) {
  const count = Math.floor((SAMPLE_RATE * durationMs) / 1000);
  const attack = Math.min(Math.floor((SAMPLE_RATE * 5) / 1000), Math.floor(count / 2));
  const release = Math.min(Math.floor((SAMPLE_RATE * 25) / 1000), Math.floor(count / 2));
  const out = new Int16Array(count);
  for (let i = 0; i < count; i++) {
    const sample = Math.sin((2 * Math.PI * freqHz * i) / SAMPLE_RATE);
    let envelope;
    if (i < attack) {
      envelope = i / attack;
    } else if (fadeOut) {
      envelope = (count - i) / (count - attack);
    } else if (i >= count - release) {
      envelope = (count - i) / release;
    } else {
      envelope = 1.0;
    }
    out[i] = Math.trunc(sample * envelope * AMPLITUDE * 32767);
  }
  return out;
}

/** 複数音を連結する。 */
function concat(...tones) {
  const total = tones.reduce((n, t) => n + t.length, 0);
  const out = new Int16Array(total);
  let offset = 0;
  for (const t of tones) {
    out.set(t, offset);
    offset += t.length;
  }
  return out;
}

/** Int16 PCM を最小限の WAV(RIFF・モノラル16bit)バイト列にする。 */
function pcmToWav(pcm) {
  const dataSize = pcm.length * BYTES_PER_SAMPLE;
  const byteRate = SAMPLE_RATE * BYTES_PER_SAMPLE; // モノラル
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // fmt チャンク長(PCM)
  buf.writeUInt16LE(1, 20); // フォーマット = PCM
  buf.writeUInt16LE(1, 22); // チャンネル = モノラル
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(BYTES_PER_SAMPLE, 32); // ブロックアライン(モノラル16bit = 2)
  buf.writeUInt16LE(16, 34); // ビット深度
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < pcm.length; i++) {
    buf.writeInt16LE(pcm[i], 44 + i * BYTES_PER_SAMPLE);
  }
  return buf;
}

// 音種ごとの PCM(Android 版 render() と同一)。
const sounds = {
  // 作業終了5秒前からの毎秒カウントダウン: 短い「ピッ」
  countdown: tone(880, 120),
  // 作業終了(0)→休憩: 澄んだ高音「ピーン」(余韻あり)
  work_end: tone(1175, 550, true),
  // 休憩終了 = 作業開始: 短い「ピー」
  break_end: tone(988, 180),
  // 全完了: 上昇アルペジオ(C-E-G-C')
  finished: concat(tone(523, 140), tone(659, 140), tone(784, 140), tone(1047, 420, true)),
};

const outDir = path.join(__dirname, 'assets', 'sounds');
fs.mkdirSync(outDir, { recursive: true });
for (const [name, pcm] of Object.entries(sounds)) {
  const file = path.join(outDir, `${name}.wav`);
  fs.writeFileSync(file, pcmToWav(pcm));
  console.log(`wrote ${file} (${pcm.length} samples)`);
}
