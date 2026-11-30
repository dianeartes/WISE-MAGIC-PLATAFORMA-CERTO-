// Modelos e estampas pré-carregadas para o Mockup de Necessaire e Bolsas

export interface BaseNecessaireModel {
  id: string;
  name: string;
  category: string;
  previewUrl: string;
  // Canvas coordinate mapping for procedural blending
  bodyPolygon: [number, number][]; // Polygon defining the printable fabric area
  zipperPolygon: [number, number][]; // Polygon for zipper tape/teeth
  zipperPuller: [number, number, number]; // [x, y, radius] for puller
  strapPolygon: [number, number][]; // Polygon for the handle/strap
}

export interface PatternPreset {
  id: string;
  name: string;
  url: string;
}

export interface ColorPreset {
  name: string;
  hex: string;
}

export const ZIPPER_COLOR_PRESETS: ColorPreset[] = [
  { name: 'Preto Clássico', hex: '#111111' },
  { name: 'Dourado Luxo', hex: '#d4af37' },
  { name: 'Prata Níquel', hex: '#c4c4c4' },
  { name: 'Rosa Chiclete', hex: '#f72585' },
  { name: 'Rosa Bebê', hex: '#fbcfe8' },
  { name: 'Lilás Mágico', hex: '#a855f7' },
  { name: 'Branco Puro', hex: '#ffffff' },
  { name: 'Marrom Café', hex: '#452b1e' },
  { name: 'Caramelo', hex: '#b47b48' },
  { name: 'Azul Turquesa', hex: '#0ea5e9' },
  { name: 'Vermelho Paixão', hex: '#dc2626' },
  { name: 'Verde Oliva', hex: '#4d7c0f' },
];

export const STRAP_COLOR_PRESETS: ColorPreset[] = [
  { name: 'Preto Ônix', hex: '#111111' },
  { name: 'Couro Caramelo', hex: '#b47b48' },
  { name: 'Couro Café', hex: '#452b1e' },
  { name: 'Algodão Cru', hex: '#f5efe6' },
  { name: 'Dourado Sintético', hex: '#d4af37' },
  { name: 'Prata Metalizado', hex: '#c4c4c4' },
  { name: 'Pink Wise', hex: '#f72585' },
  { name: 'Lilás Delicado', hex: '#a855f7' },
  { name: 'Azul Marinho', hex: '#1e3a8a' },
  { name: 'Verde Militar', hex: '#3f6212' },
  { name: 'Terracota', hex: '#c2410c' },
  { name: 'Branco Neve', hex: '#ffffff' },
];

// SVGs elegantes e detalhados de 4 modelos reais de bolsas e necessaires
const SVG_NECESSAIRE_BOX = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="%231a102c"/>
      <stop offset="100%" stop-color="%230b0516"/>
    </radialGradient>
    <linearGradient id="bodyShading" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="%23ffffff"/>
      <stop offset="60%" stop-color="%23f4effa"/>
      <stop offset="100%" stop-color="%23ddd3eb"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="25" stdDeviation="22" flood-color="%23000000" flood-opacity="0.6"/>
    </filter>
  </defs>
  <rect width="800" height="600" fill="url(%23bg)"/>
  
  <!-- Sombra no chão do estúdio -->
  <ellipse cx="400" cy="510" rx="280" ry="35" fill="%23000000" opacity="0.6" filter="blur(15px)"/>
  
  <!-- Alça lateral em couro/sintético (lado esquerdo) -->
  <path id="strap" d="M 175 290 C 130 300 80 340 70 395 C 60 450 100 485 145 470 C 175 460 195 425 205 380 L 180 375 C 175 405 160 435 140 442 C 115 450 92 430 98 395 C 104 360 145 325 175 315 Z" fill="%23221b28" filter="url(%23shadow)"/>
  <rect x="175" y="285" width="22" height="32" rx="4" fill="%23c4a24c"/>
  
  <!-- Corpo da Necessaire Box com volume curvo 3D -->
  <g filter="url(%23shadow)">
    <!-- Base e corpo principal -->
    <path id="body" d="M 200 240 C 200 220 220 205 250 205 L 610 205 C 640 205 660 220 660 240 L 675 440 C 675 465 650 480 620 480 L 240 480 C 210 480 185 465 185 440 Z" fill="url(%23bodyShading)"/>
    
    <!-- Costuras laterais sutis e vinco 3D -->
    <path d="M 255 210 L 245 475" stroke="%23cbb7de" stroke-width="2" stroke-dasharray="4,4" fill="none"/>
    <path d="M 605 210 L 615 475" stroke="%23cbb7de" stroke-width="2" stroke-dasharray="4,4" fill="none"/>
    <path d="M 195 435 C 230 465 630 465 665 435" stroke="%23000000" stroke-width="1.5" opacity="0.1" fill="none"/>
    
    <!-- Trilho do Zíper no topo -->
    <path id="zipper" d="M 230 205 L 630 205 L 630 222 L 230 222 Z" fill="%231a1a1a"/>
    <!-- Dentes de metal do zíper -->
    <line x1="230" y1="213" x2="630" y2="213" stroke="%23d4af37" stroke-width="4" stroke-dasharray="3,3"/>
    
    <!-- Puxador e cursor dourado do zíper -->
    <g id="puller" transform="translate(320, 202)">
      <rect x="0" y="0" width="18" height="22" rx="3" fill="%23e5c158" stroke="%239a7b2c" stroke-width="1.5"/>
      <path d="M 9 22 L 9 52 L 2 56 L 2 62 L 16 62 L 16 56 L 9 52" fill="%23d4af37" stroke="%238a6a20" stroke-width="1.5"/>
      <circle cx="9" cy="35" r="3" fill="%231a1a1a"/>
    </g>
  </g>
</svg>`;

const SVG_NECESSAIRE_SLIM = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <radialGradient id="bgSlim" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="%23160e27"/>
      <stop offset="100%" stop-color="%23080312"/>
    </radialGradient>
    <linearGradient id="bodySlim" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="%23ffffff"/>
      <stop offset="70%" stop-color="%23f6f3fa"/>
      <stop offset="100%" stop-color="%23e2d8ec"/>
    </linearGradient>
    <filter id="shadowSlim" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="20" stdDeviation="20" flood-color="%23000000" flood-opacity="0.55"/>
    </filter>
  </defs>
  <rect width="800" height="600" fill="url(%23bgSlim)"/>
  <ellipse cx="400" cy="490" rx="300" ry="30" fill="%23000000" opacity="0.6" filter="blur(14px)"/>
  
  <!-- Alça de pulso elegante (Lado Direito) -->
  <path id="strap" d="M 645 235 C 710 245 750 300 740 370 C 730 430 680 470 635 440 C 610 420 625 385 645 375 C 675 365 710 395 715 365 C 720 315 690 270 645 255 Z" fill="%23221b28" filter="url(%23shadowSlim)"/>
  <circle cx="642" cy="245" r="7" fill="%23d4af37"/>

  <!-- Corpo Necessaire Slim de Mão -->
  <g filter="url(%23shadowSlim)">
    <path id="body" d="M 160 250 C 160 235 180 220 210 220 L 630 220 C 660 220 680 235 680 250 L 660 445 C 660 465 635 475 605 475 L 235 475 C 205 475 180 465 180 445 Z" fill="url(%23bodySlim)"/>
    
    <!-- Zíper superior metálico -->
    <path id="zipper" d="M 195 220 L 645 220 L 645 236 L 195 236 Z" fill="%231a1a1a"/>
    <line x1="195" y1="228" x2="645" y2="228" stroke="%23c0c0c0" stroke-width="3.5" stroke-dasharray="3,3"/>
    
    <!-- Cursor do zíper prata -->
    <g id="puller" transform="translate(250, 218)">
      <rect x="0" y="0" width="16" height="20" rx="2" fill="%23dcdcdc" stroke="%23777777" stroke-width="1"/>
      <path d="M 8 20 L 8 46 L 2 50 L 14 50 Z" fill="%23c4c4c4" stroke="%23666666" stroke-width="1"/>
    </g>
  </g>
</svg>`;

const SVG_BOLSA_TRAPEZIO = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <radialGradient id="bgTrap" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="%23180d2c"/>
      <stop offset="100%" stop-color="%230a0414"/>
    </radialGradient>
    <linearGradient id="bodyTrap" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="%23ffffff"/>
      <stop offset="65%" stop-color="%23f7f2fb"/>
      <stop offset="100%" stop-color="%23e1d6ed"/>
    </linearGradient>
    <filter id="shadowTrap" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="22" stdDeviation="22" flood-color="%23000000" flood-opacity="0.6"/>
    </filter>
  </defs>
  <rect width="800" height="600" fill="url(%23bgTrap)"/>
  <ellipse cx="400" cy="510" rx="310" ry="38" fill="%23000000" opacity="0.65" filter="blur(16px)"/>
  
  <!-- Alça de ombro / tiracolo curva superior -->
  <path id="strap" d="M 280 200 C 280 90 520 90 520 200 L 498 200 C 498 115 302 115 302 200 Z" fill="%23221b28" filter="url(%23shadowTrap)"/>
  <rect x="274" y="195" width="30" height="15" rx="3" fill="%23d4af37"/>
  <rect x="494" y="195" width="30" height="15" rx="3" fill="%23d4af37"/>

  <!-- Corpo em Formato Trapézio Elegante -->
  <g filter="url(%23shadowTrap)">
    <path id="body" d="M 260 215 C 260 200 280 190 310 190 L 490 190 C 520 190 540 200 540 215 L 680 445 C 680 475 645 490 605 490 L 195 490 C 155 490 120 475 120 445 Z" fill="url(%23bodyTrap)"/>
    
    <!-- Zíper superior -->
    <path id="zipper" d="M 290 190 L 510 190 L 510 206 L 290 206 Z" fill="%231a1a1a"/>
    <line x1="290" y1="198" x2="510" y2="198" stroke="%23d4af37" stroke-width="4" stroke-dasharray="3,3"/>
    
    <!-- Puxador dourado -->
    <g id="puller" transform="translate(380, 188)">
      <rect x="0" y="0" width="16" height="20" rx="2" fill="%23d4af37" stroke="%239a7b2c" stroke-width="1"/>
      <path d="M 8 20 L 8 48 L 3 52 L 13 52 Z" fill="%23c49e28"/>
    </g>
  </g>
</svg>`;

const SVG_ESTOJO_TUBULAR = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <radialGradient id="bgTub" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="%23150b24"/>
      <stop offset="100%" stop-color="%2307020e"/>
    </radialGradient>
    <linearGradient id="bodyTub" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="%23ffffff"/>
      <stop offset="50%" stop-color="%23f5eefb"/>
      <stop offset="100%" stop-color="%23dcd0ec"/>
    </linearGradient>
    <filter id="shadowTub" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="24" stdDeviation="20" flood-color="%23000000" flood-opacity="0.6"/>
    </filter>
  </defs>
  <rect width="800" height="600" fill="url(%23bgTub)"/>
  <ellipse cx="400" cy="480" rx="320" ry="32" fill="%23000000" opacity="0.6" filter="blur(15px)"/>
  
  <!-- Puxador lateral de tecido/fita (alça lateral) -->
  <path id="strap" d="M 120 310 C 95 315 80 340 80 360 C 80 380 95 405 120 410 L 120 385 C 105 380 98 370 98 360 C 98 350 105 340 120 335 Z" fill="%23221b28" filter="url(%23shadowTub)"/>

  <!-- Corpo do Estojo Cilíndrico/Oval -->
  <g filter="url(%23shadowTub)">
    <!-- Corpo -->
    <path id="body" d="M 150 290 C 150 250 190 230 260 230 L 620 230 C 690 230 730 250 730 290 L 730 420 C 730 460 690 480 620 480 L 260 480 C 190 480 150 460 150 420 Z" fill="url(%23bodyTub)"/>
    
    <!-- Zíper central que cruza o estojo -->
    <path id="zipper" d="M 180 345 L 700 345 L 700 363 L 180 363 Z" fill="%231a1a1a"/>
    <line x1="180" y1="354" x2="700" y2="354" stroke="%23d4af37" stroke-width="3.5" stroke-dasharray="3,3"/>
    
    <!-- Cursor do zíper central -->
    <g id="puller" transform="translate(420, 344)">
      <rect x="0" y="0" width="18" height="20" rx="3" fill="%23d4af37" stroke="%238c6d17" stroke-width="1"/>
      <path d="M 9 20 L 9 50 L 3 55 L 15 55 Z" fill="%23e5c158"/>
    </g>
  </g>
</svg>`;

export const BASE_NECESSAIRE_PRESETS: BaseNecessaireModel[] = [
  {
    id: 'necessaire-box',
    name: 'Necessaire Box com Alça',
    category: 'Necessaires Box',
    previewUrl: SVG_NECESSAIRE_BOX,
    bodyPolygon: [
      [200, 240], [250, 205], [610, 205], [660, 240],
      [675, 440], [620, 480], [240, 480], [185, 440]
    ],
    zipperPolygon: [
      [230, 205], [630, 205], [630, 222], [230, 222]
    ],
    zipperPuller: [320, 202, 25],
    strapPolygon: [
      [175, 290], [70, 395], [100, 485], [145, 470], [205, 380]
    ]
  },
  {
    id: 'necessaire-slim',
    name: 'Necessaire Slim de Mão',
    category: 'Clutches & Slim',
    previewUrl: SVG_NECESSAIRE_SLIM,
    bodyPolygon: [
      [160, 250], [210, 220], [630, 220], [680, 250],
      [660, 445], [605, 475], [235, 475], [180, 445]
    ],
    zipperPolygon: [
      [195, 220], [645, 220], [645, 236], [195, 236]
    ],
    zipperPuller: [250, 218, 22],
    strapPolygon: [
      [645, 235], [750, 300], [740, 370], [680, 470], [635, 440]
    ]
  },
  {
    id: 'bolsa-trapezio',
    name: 'Bolsinha Trapézio com Alça',
    category: 'Bolsas & Frasqueiras',
    previewUrl: SVG_BOLSA_TRAPEZIO,
    bodyPolygon: [
      [260, 215], [310, 190], [490, 190], [540, 215],
      [680, 445], [605, 490], [195, 490], [120, 445]
    ],
    zipperPolygon: [
      [290, 190], [510, 190], [510, 206], [290, 206]
    ],
    zipperPuller: [380, 188, 22],
    strapPolygon: [
      [280, 200], [280, 90], [520, 90], [520, 200]
    ]
  },
  {
    id: 'estojo-tubular',
    name: 'Estojo Tubular com Puxador',
    category: 'Estojos & Organizadores',
    previewUrl: SVG_ESTOJO_TUBULAR,
    bodyPolygon: [
      [150, 290], [260, 230], [620, 230], [730, 290],
      [730, 420], [620, 480], [260, 480], [150, 420]
    ],
    zipperPolygon: [
      [180, 345], [700, 345], [700, 363], [180, 363]
    ],
    zipperPuller: [420, 344, 22],
    strapPolygon: [
      [120, 310], [80, 360], [120, 410]
    ]
  }
];

export const PATTERN_PRESETS: PatternPreset[] = [
  {
    id: 'floral-rosa',
    name: 'Floral Romântico',
    url: '/assets/library/papel-floral-rosa.jpg',
  },
  {
    id: 'estrelas-natal',
    name: 'Estrelas Douradas',
    url: '/assets/library/papel-natal.jpg',
  },
  {
    id: 'xadrez-lilas',
    name: 'Xadrez Lilás Candy',
    url: '/assets/library/papel-xadrez-lilas.jpg',
  },
  {
    id: 'infantil-candy',
    name: 'Poá Infantil',
    url: '/assets/library/papel-infantil.jpg',
  },
];
