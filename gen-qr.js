// 現在動いているExpoトンネルの公開URLをngrokのローカルAPI(4040)から取得し、
// Expo Go用の exp:// URL のQRコードを PNG とターミナル文字列で生成する。
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

async function getTunnelUrl() {
  const res = await fetch('http://localhost:4040/api/tunnels');
  const data = await res.json();
  const https = data.tunnels.find((t) => t.proto === 'https');
  if (!https) throw new Error('https tunnel not found');
  // https://xxx.exp.direct -> exp://xxx.exp.direct
  return https.public_url.replace(/^https:\/\//, 'exp://');
}

async function main() {
  const expUrl = await getTunnelUrl();
  console.log('EXP_URL=' + expUrl);

  const pngPath = path.join(__dirname, 'expo-qr.png');
  await QRCode.toFile(pngPath, expUrl, { width: 600, margin: 2 });
  console.log('PNG_WRITTEN=' + pngPath);

  const terminal = await QRCode.toString(expUrl, { type: 'terminal', small: true });
  console.log('--- TERMINAL QR ---');
  console.log(terminal);
}

main().catch((e) => {
  console.error('ERROR: ' + e.message);
  process.exit(1);
});
