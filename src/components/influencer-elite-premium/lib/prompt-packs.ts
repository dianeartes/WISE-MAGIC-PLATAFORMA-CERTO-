export type PromptItem = { id: string; title: string; text: string };
export type PromptPack = { id: string; title: string; subtitle: string; items: PromptItem[] };

const KEEP =
  "Use the uploaded image as the EXCLUSIVE reference. Keep the product 100% identical (same shape, colors, print, logo, zippers, hardware, stitching and straps) and the model identical (same face, hair, skin tone and outfit). Do not add or remove any detail. Hands must be natural, no deformation. No captions, no on-screen text, no watermark. Hyper-realistic, natural motion at 24fps, 4K, vertical 1080x1920.";

const productItems: Array<[string, string]> = [
  [
    "Giro lento",
    "The product rotates slowly on its own axis in the model's hands, revealing every side. Studio lighting with soft gold accents highlighting the premium texture and materials. Smooth cinematic motion, shallow depth of field, luxury commercial style.",
  ],
  [
    "Mão feminina segurando",
    "A delicate female hand enters the frame and slowly uncovers the product, pulling away a soft fabric. Warm natural light, the subject is revealed with elegance. Perfect focus on the product, natural hand movement, smooth camera track.",
  ],
  [
    "Reveal com sombra",
    "Cinematic reveal of the product: the scene starts in deep shadow and a soft, elegant golden light slides across the object, revealing its texture and branding. Luxury product photography in motion, realistic reflections, highly detailed.",
  ],
  [
    "Reflexo no espelho",
    "The product sits on a flawless reflective surface. A slow camera orbit catches the reflection below. Diffused lighting creates a soft halo around the product's silhouette. Minimal, editorial, seamless commercial look.",
  ],
  [
    "Caixa abrindo",
    "A premium, minimalist product placed slowly and elegantly by the model, revealing the pristine product inside the packaging. Soft particles floating in the air. Warm cinematic sunlight streaming in from a side window. Gentle camera movement, extremely detailed realistic shadows, luxury commercial feel.",
  ],
  [
    "Flutuando no ar",
    "The product elegantly levitates and rotates slowly in mid-air against a clean, soft-focus background with abstract golden flowers. Gentle defying gravity motion, gentle sway and smooth arcs. Cinematic depth of field, sharp focus on the object, ultra-realistic lighting, high-end commercial aesthetic. 8K resolution.",
  ],
  [
    "Zoom nos detalhes",
    "Extreme macro shot of the product surface. The camera slowly glides over the intricate details, stitching and premium materials. Flawless focus pull highlighting the high-quality craftsmanship. Studio macro lighting, smooth cinematic slider, ultra-realistic, photorealistic textures, 4K.",
  ],
  [
    "Iluminação de janela",
    "The product is presented on a wooden table. Cinematic golden-hour sunlight casts soft, well-defined shadows of leaves across the product. The camera slowly tilts up. Natural, warm, lifestyle aesthetic, hyper-realistic, high-end commercial style, cinematic depth of field.",
  ],
  [
    "Ação suave",
    "Slow motion cinematic shot of the product in action. It is a spray, a fine, elegant mist disperses into the air catching the light. Every drop is in perfect focus, elegant, elegant interaction moment. Crisp focus, high-speed camera effect, deep cinematic colors, premium luxury feel. 4K.",
  ],
  [
    "Bancada de mármore",
    "The product rests elegantly on a pristine white marble countertop. Beside it, a subtly blurred vase with fresh flowers. The camera performs a slow, smooth dolly right. Bright, airy, minimalist luxury aesthetic, extremely realistic materials, perfect lighting, 8K.",
  ],
  [
    "Fundo infinito",
    "The product perfectly centered on a seamless, endless white cyclorama background. Perfect, even studio lighting with absolutely no harsh shadows. The camera slowly pushes in, then subtly pulls back to reveal the full silhouette of the item. Ultra-clean, iconic, premium commercial style, ultra-sharp detail, 8K.",
  ],
];

const modelItems: Array<[string, string]> = [
  [
    "Mostrando a roupa",
    "A woman takes a mirror selfie in a luxury bedroom. She rotates slowly in front of the mirror with confident and natural movements while showcasing her outfit. She gently touches the fabric and adjusts the piece to highlight its cut. The camera stays steady on the phone, capturing subtle details, stitching and texture. Natural body movement, realistic hair physics, luxury influencer aesthetic, premium fashion commercial style, smooth cinematic motion, ultra-realistic 4K.",
  ],
  [
    "Mão na cintura",
    "A woman filming herself in a mirror inside a luxury bedroom. She poses with one hand confidently on her waist while slightly shifting her hip to the side, highlighting the silhouette of the outfit. The camera gradually zooms closer, capturing fabric details, stitching and natural fit. Natural body movement, realistic hair physics, luxury influencer aesthetic, premium fashion commercial style, ultra-realistic 4K.",
  ],
  [
    "Meio giro",
    "A woman takes a mirror selfie in a luxury bedroom. She performs a smooth half turn to reveal the back of the outfit, then returns to the front naturally. The camera gradually zooms closer, capturing fabric details, stitching and natural fit. Natural body movement, realistic hair physics, luxury influencer aesthetic, smooth cinematic motion, ultra-realistic 4K.",
  ],
  [
    "Levantando a perna",
    "A woman takes a mirror selfie in a luxury bedroom. She steps one leg slightly forward to show the movement and flow of the piece, then returns to a relaxed, confident pose. The camera slightly tilts down following the motion. Natural body movement, realistic hair physics, luxury influencer aesthetic, premium fashion commercial style, ultra-realistic 4K.",
  ],
  [
    "Ajustando o cabelo",
    "A woman takes a mirror selfie in a luxury bedroom. She gently runs her fingers through her hair, adjusting it with elegant and natural movements while showcasing her outfit. The camera gradually zooms closer, capturing fabric details, stitching and natural fit. Natural body movement, realistic hair physics, luxury influencer aesthetic, premium fashion commercial style, ultra-realistic 4K.",
  ],
  [
    "Apontando pro carrinho",
    "A woman takes a mirror selfie in a luxury bedroom. She takes one step closer to the mirror and points delicately to the fit and details of the outfit. The camera gradually zooms closer, capturing fabric details, stitching and natural fit. Natural body movement, realistic hair physics, luxury influencer aesthetic, premium fashion commercial style, ultra-realistic 4K.",
  ],
  [
    "POV realista",
    "Cinematic POV of a woman presenting the outfit as if walking a runway. The subject starts far away, walking confidently toward the camera. She makes a small, natural adjustment to the outfit, a subtle touch near the waistline or sleeve. She keeps a natural, confident expression and a warm, magnetic smile. Real natural light, softly diffused, wide space with natural gesture and dominant posture. The camera slowly tracks backwards, natural fabric physics, luxury editorial style, ultra-realistic 4K.",
  ],
  [
    "Mirror selfie / celular",
    "A woman films herself with her phone in front of a full-length mirror in a luxury bedroom. She slowly steps closer to the mirror, then slightly away, keeping the phone steady with a confident and slightly playful expression. Her outfit stays perfectly identical the whole time. Natural body movement, realistic hair physics, luxury influencer aesthetic, ultra-realistic 4K.",
  ],
  [
    "Caminhada confiante",
    "Luxury minimalist setting. The woman walks slowly and confidently toward the camera with a slight sway in her hips, showcasing the outfit's movement. She pauses gracefully, adjusts her collar or bag, and delivers a powerful pose before stepping back slightly. Natural body movement, realistic hair physics, luxury influencer aesthetic, smooth cinematic camera push-in, ultra-realistic 4K.",
  ],
  [
    "Transição rápida",
    "Mirror selfie. Her hand covers the camera lens for a split second. When she removes her hand, she is in a completely different, highly stylized pose showcasing the outfit's best angle. Natural body movement, realistic hair physics, luxury influencer aesthetic, premium fashion commercial style, ultra-realistic 4K.",
  ],
  [
    "Close-up nos detalhes",
    "Very close zoom on the torso and accessories. The model slowly, deliberately and gently adjusts a necklace, a button, or the hem of the shirt, letting the light play on the premium texture. Natural body movement, realistic hair physics, luxury influencer aesthetic, premium fashion commercial style, smooth cinematic motion, ultra-realistic 4K.",
  ],
];

const toItems = (list: Array<[string, string]>): PromptItem[] =>
  list.map(([title, text], i) => ({
    id: String(i + 1).padStart(2, "0"),
    title,
    text: `${text} ${KEEP}`,
  }));

export const PROMPT_PACKS: PromptPack[] = [
  {
    id: "produto",
    title: "Pack de Prompts Criativos para Produtos",
    subtitle: "Copie e cole no campo de prompt do vídeo",
    items: toItems(productItems),
  },
  {
    id: "modelo",
    title: "Biblioteca de Movimentos (Modelo)",
    subtitle: "Movimentos de modelo e câmera prontos para usar",
    items: toItems(modelItems),
  },
];
