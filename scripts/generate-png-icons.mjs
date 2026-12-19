import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function convertSvgToPng(inputSvg, outputPng, width, height) {
  try {
    const svgBuffer = fs.readFileSync(inputSvg);
    await sharp(svgBuffer)
      .resize(width, height)
      .png()
      .toFile(outputPng);
    console.log(`Created ${outputPng} (${width}x${height})`);
  } catch (error) {
    console.error(`Error converting ${inputSvg}:`, error);
  }
}

async function main() {
  const publicDir = path.join(__dirname, '..', 'public');
  
  await convertSvgToPng(
    path.join(publicDir, 'pwa-192x192.svg'),
    path.join(publicDir, 'pwa-192x192.png'),
    192, 192
  );
  
  await convertSvgToPng(
    path.join(publicDir, 'pwa-512x512.svg'),
    path.join(publicDir, 'pwa-512x512.png'),
    512, 512
  );
  
  await convertSvgToPng(
    path.join(publicDir, 'apple-touch-icon.svg'),
    path.join(publicDir, 'apple-touch-icon.png'),
    180, 180
  );
  
  console.log('All PNG icons created successfully!');
}

main();