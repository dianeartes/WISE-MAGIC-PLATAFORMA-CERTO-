// Gera os ícones do PWA (public/icon-192.png, public/icon-512.png e
// public/apple-touch-icon.png) a partir das cópias em base64 guardadas em
// scripts/pwa-icons/. Sem dependências: só Node.
// Roda sozinho antes do build (script "prebuild") e junto com o "dev".
//
// Por que não guardar o PNG direto no GitHub? O envio de arquivos por aqui
// só aceita texto, e PNG é binário — na tentativa, o arquivo chegou
// corrompido. O base64 é texto, viaja certo e vira PNG de novo nesta hora.
// A imagem é a mascote da WiseMagic (public/images/mascote-wisemagic.png),
// recortada em quadrado, com fundo #0e041d e margem de segurança.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const icons = [
  ['icon-192.png.b64', 'icon-192.png'],
  ['icon-512.png.b64', 'icon-512.png'],
  ['apple-touch-icon.png.b64', 'apple-touch-icon.png'],
];

for (const [src, dest] of icons) {
  const b64 = readFileSync(join(root, 'scripts', 'pwa-icons', src), 'utf8').trim();
  const png = Buffer.from(b64, 'base64');
  if (png.length < 8 || png.subarray(1, 4).toString('latin1') !== 'PNG') {
    throw new Error(`scripts/pwa-icons/${src} não é um PNG válido`);
  }
  const out = join(root, 'public', dest);
  if (existsSync(out) && readFileSync(out).equals(png)) {
    console.log(`ícone PWA ok (já existe): public/${dest}`);
    continue;
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, png);
  console.log(`ícone PWA gerado: public/${dest}`);
}
