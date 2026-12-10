import sharp from 'sharp';

// SVG con una casa stilizzata su sfondo blu
const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <!-- Sfondo blu -->
  <rect width="512" height="512" rx="96" fill="#1565c0"/>
  
  <!-- Tetto -->
  <polygon points="256,80 60,240 452,240" fill="none" stroke="white" stroke-width="32" stroke-linejoin="round"/>
  
  <!-- Muri -->
  <rect x="120" y="240" width="272" height="180" fill="none" stroke="white" stroke-width="32" rx="8"/>
  
  <!-- Porta -->
  <rect x="208" y="320" width="96" height="100" fill="white" rx="8"/>
  
  <!-- Finestra sinistra -->
  <rect x="144" y="272" width="48" height="48" fill="white" rx="6"/>
  
  <!-- Finestra destra -->
  <rect x="320" y="272" width="48" height="48" fill="white" rx="6"/>
  
  <!-- Camino -->
  <rect x="360" y="120" width="32" height="80" fill="white" rx="4"/>
</svg>
`;

async function generate(size) {
  const buf = await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toBuffer();
  const fs = await import('fs');
  fs.writeFileSync(`public/icon-${size}.png`, buf);
  console.log(`✓ icon-${size}.png`);
}

await generate(192);
await generate(512);
