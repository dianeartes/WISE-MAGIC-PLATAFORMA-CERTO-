import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { MugColors } from "@/lib/mug/models";
import { porcelainWrapLayout } from "@/lib/mug/wrap-layout";

export type ProductKind = "porcelana" | "garrafa" | "squeeze" | "copo";
export type PosterFormat = "feed" | "story";
export type PosterScene = "claro" | "lilas" | "escuro";
export type PreviewHandle = {
  capture: (format: PosterFormat) => string;
  reset: () => void;
  record: (options: {
    format: PosterFormat;
    soundtrack: boolean;
    narration?: Blob;
    onProgress: (progress: number) => void;
  }) => Promise<Blob>;
};

type Props = {
  artUrl: string;
  kind: ProductKind;
  colors: MugColors;
  printWidthCm: number;
  diameterCm: number;
  two: boolean;
  spinning: boolean;
  scene: PosterScene;
  backgroundUrl?: string;
};

type ThreeLib = typeof import("three");
type ThreeWorld = {
  three: ThreeLib;
  renderer: import("three").WebGLRenderer;
  scene: import("three").Scene;
  camera: import("three").PerspectiveCamera;
  controls: import("three/addons/controls/OrbitControls.js").OrbitControls;
  mugs: import("three").Group[];
  ceramic: Array<{ body: import("three").MeshPhysicalMaterial; handle: import("three").MeshPhysicalMaterial; interior: import("three").MeshPhysicalMaterial; rim: import("three").MeshPhysicalMaterial }>;
  texture?: import("three").Texture;
  environment?: import("three").Texture;
  disposeEnv?: () => void;
};

// A arte fica de frente para a câmera: no cilindro do Three.js a alça (+X)
// está em UV u=0.25 e o centro da arte em u=0.75 (-X); girar o grupo em
// +90° põe a arte de frente (+Z) e a alça atrás, sem passar por cima da arte.
const FRONT_ROTATION = Math.PI / 2;

type FallbackWorld = {
  canvas: HTMLCanvasElement;
  angle: number;
  zoom: number;
  draw: () => void;
  drawInto: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
};

// Retângulo com cantos arredondados sem depender de ctx.roundRect
// (navegador antigo também abre a reserva 2D).
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// Desenho 2D da caneca/produto com a arte, usado quando o WebGL não está
// disponível neste dispositivo (a visualização 3D não abre e o painel
// ficava em branco). A arte fica de frente; a alça fica na lateral e nunca
// cobre o centro da arte. Arraste para girar, como na versão 3D.
function paintFallbackProduct(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { kind: ProductKind; colors: MugColors; art: HTMLImageElement | null; angle: number; zoom: number; two: boolean },
) {
  const { kind, colors, art, two } = opts;
  const tall = kind !== "porcelana";
  const count = two ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const angle = opts.angle + (two && i === 1 ? Math.PI : 0);
    const cx = two ? w * (i === 0 ? 0.27 : 0.73) : w * 0.5;
    const cy = h * 0.5;
    const base = Math.min(w / 440, h / 390) * opts.zoom * (two ? 0.58 : 1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(base, base * (tall ? 1.32 : 1));
    // Sombra de contato no chão.
    ctx.fillStyle = "#3d304528";
    ctx.beginPath();
    ctx.ellipse(0, 157, 140, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    const drawHandle = () => {
      ctx.save();
      ctx.scale(Math.cos(angle), 1);
      ctx.beginPath();
      ctx.moveTo(102, -95);
      ctx.bezierCurveTo(220, -103, 219, -10, 207, 37);
      ctx.bezierCurveTo(194, 123, 131, 109, 98, 88);
      ctx.lineWidth = 31;
      ctx.strokeStyle = colors.handle;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#ffffff69";
      ctx.stroke();
      ctx.restore();
    };
    // Alça atrás do corpo quando virada para o fundo; na frente quando está do lado de cá.
    if (kind === "porcelana" && Math.cos(angle) <= 0) drawHandle();
    // Corpo com a arte enrolada (a arte fica de frente quando angle = 0).
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-108, -113);
    ctx.lineTo(108, -113);
    ctx.lineTo(103, 113);
    ctx.bezierCurveTo(101, 150, -102, 150, -103, 113);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = colors.body;
    ctx.fillRect(-110, -117, 220, 275);
    if (art?.complete && art.naturalWidth) {
      for (let x = -105; x < 106; x += 1.4) {
        const theta = Math.asin(Math.max(-1, Math.min(1, x / 106)));
        const u = ((0.5 + (theta - angle) / (2 * Math.PI)) % 1 + 1) % 1;
        const sx = Math.min(art.naturalWidth - 2, Math.floor(u * (art.naturalWidth - 2)));
        ctx.drawImage(art, sx, 0, 2, art.naturalHeight, x, -116, 1.4, 261);
      }
    }
    const shade = ctx.createLinearGradient(-108, 0, 108, 0);
    shade.addColorStop(0, "#16101b55");
    shade.addColorStop(0.23, "#ffffff08");
    shade.addColorStop(0.5, "#ffffff40");
    shade.addColorStop(0.8, "#ffffff00");
    shade.addColorStop(1, "#19101c66");
    ctx.fillStyle = shade;
    ctx.fillRect(-110, -116, 220, 270);
    // Brilho da porcelana: faixa de luz suave na diagonal, sem apagar a arte.
    const gloss = ctx.createLinearGradient(-108, -116, 40, 150);
    gloss.addColorStop(0, "#ffffff2e");
    gloss.addColorStop(0.45, "#ffffff10");
    gloss.addColorStop(1, "#ffffff00");
    ctx.fillStyle = gloss;
    ctx.fillRect(-110, -116, 220, 270);
    ctx.restore();
    if (kind === "porcelana" && Math.cos(angle) > 0) drawHandle();
    if (kind === "porcelana" || kind === "copo") {
      ctx.fillStyle = colors.rim;
      ctx.beginPath();
      ctx.ellipse(0, -114, 108, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.interior;
      ctx.beginPath();
      ctx.ellipse(0, -116, 95, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff9a";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(0, -115, 105, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === "garrafa") {
      ctx.fillStyle = colors.handle;
      rr(ctx, -52, -142, 104, 34, 10);
      ctx.fill();
      ctx.fillRect(-30, -112, 60, 8);
    } else {
      // Squeeze: tampa colorida com bico.
      ctx.fillStyle = colors.handle;
      rr(ctx, -92, -142, 184, 34, 12);
      ctx.fill();
      rr(ctx, 28, -152, 34, 16, 6);
      ctx.fill();
    }
    ctx.restore();
  }
}

function createMug(THREE: ThreeLib, kind: ProductKind, colors: MugColors) {
  const group = new THREE.Group();
  // Glazed porcelain finish: neutral white ceramic with a tighter, cleaner
  // specular highlight and stronger environment reflections. Keep this
  // material exclusive to the porcelain mug so bottle/squeeze finishes stay unchanged.
  const porcelain = (color: string) => new THREE.MeshPhysicalMaterial({
    color,
    // High-gloss glazed ceramic: a smooth surface with crisp studio reflections.
    roughness: 0.055,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.012,
    envMapIntensity: 2.8,
    ior: 1.52,
    side: THREE.DoubleSide,
  });
  const gloss = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.7, ior: 1.5, side: THREE.DoubleSide });
  const materials = kind === "porcelana"
    ? { body: porcelain("#ffffff"), handle: porcelain(colors.handle), interior: porcelain(colors.interior), rim: porcelain(colors.rim) }
    : { body: gloss("#ffffff"), handle: gloss(colors.handle), interior: gloss(colors.interior), rim: gloss(colors.rim) };
  const mesh = (geometry: import("three").BufferGeometry, material: import("three").Material, y=0) => { const m = new THREE.Mesh(geometry, material);m.position.y=y;group.add(m);return m; };
  if (kind === "porcelana") {
    // Straight, tall 325 ml porcelain silhouette inspired by the supplied photo.
    // The top transitions smoothly into the interior: no protruding torus/rim.
    mesh(new THREE.CylinderGeometry(1.025, .98, 2.78, 128, 12, true), materials.body);
    const upperLip = new THREE.LatheGeometry([
      new THREE.Vector2(1.025, 1.37),
      new THREE.Vector2(1.025, 1.39),
      new THREE.Vector2(1.016, 1.414),
      new THREE.Vector2(.990, 1.429),
      new THREE.Vector2(.961, 1.429),
      new THREE.Vector2(.937, 1.415),
      new THREE.Vector2(.930, 1.39),
    ], 128);
    mesh(upperLip, materials.rim);
    mesh(new THREE.CylinderGeometry(.930, .915, .36, 128, 1, true), materials.interior, 1.21);
    const inside=mesh(new THREE.CircleGeometry(.915,128),materials.interior,1.03);inside.rotation.x=-Math.PI/2;
    // Slightly rounded porcelain foot, with no contrasting bottom stripe.
    mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, -1.455),
      new THREE.Vector2(.895, -1.455),
      new THREE.Vector2(.946, -1.443),
      new THREE.Vector2(.975, -1.416),
      new THREE.Vector2(.98, -1.39),
    ],128),materials.rim);
    // Rounded porcelain handle with the fuller thickness of the reference mug.
    const handlePath=new THREE.CatmullRomCurve3([
      new THREE.Vector3(.995,1.06,0),new THREE.Vector3(1.31,1.04,0),
      new THREE.Vector3(1.72,.73,0),new THREE.Vector3(1.91,.18,0),
      new THREE.Vector3(1.87,-.33,0),new THREE.Vector3(1.61,-.83,0),
      new THREE.Vector3(1.27,-.98,0),new THREE.Vector3(.985,-.88,0),
    ],false,"centripetal");
    mesh(new THREE.TubeGeometry(handlePath,120,.132,28,false),materials.handle);
  } else if (kind === "copo") {
    mesh(new THREE.CylinderGeometry(1.01,.86,2.9,120,1,true),materials.body);
    const rim=mesh(new THREE.TorusGeometry(1.01,.075,24,120),materials.rim,1.47);rim.rotation.x=Math.PI/2;
    const inside=mesh(new THREE.CircleGeometry(.97,120),materials.interior,1.45);inside.rotation.x=-Math.PI/2;
    mesh(new THREE.CylinderGeometry(.86,.86,.10,120),materials.rim,-1.49);
    // A narrow decorative band gives the large tumbler a recognizable silhouette.
    const band=mesh(new THREE.TorusGeometry(.99,.042,12,120),materials.rim,1.42);band.rotation.x=Math.PI/2;
  } else if (kind === "garrafa") {
    // Taller uninterrupted printable body, with softly rounded shoulders
    // instead of the former sharp funnel-shaped transition.
    mesh(new THREE.CylinderGeometry(.92,.95,2.94,128,4,true),materials.body,-.15);
    mesh(new THREE.LatheGeometry([
      new THREE.Vector2(.92,1.31),new THREE.Vector2(.92,1.35),
      new THREE.Vector2(.90,1.41),new THREE.Vector2(.85,1.48),
      new THREE.Vector2(.76,1.57),new THREE.Vector2(.64,1.64),
      new THREE.Vector2(.58,1.69),
    ],128),materials.interior);
    mesh(new THREE.CylinderGeometry(.58,.58,.21,128),materials.rim,1.79);
    mesh(new THREE.CylinderGeometry(.70,.67,.24,128),materials.handle,2.00);
    mesh(new THREE.CylinderGeometry(.52,.52,.24,128),materials.handle,2.23);
    const capTop=mesh(new THREE.CircleGeometry(.52,100),materials.handle,2.35);capTop.rotation.x=-Math.PI/2;
    // Compact cap strap, close to the body like the white bottle reference.
    const loop=new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.63,2.04,0),new THREE.Vector3(-.99,2.18,0),
      new THREE.Vector3(-1.39,2.00,0),new THREE.Vector3(-1.52,1.68,0),
      new THREE.Vector3(-1.36,1.49,0),new THREE.Vector3(-1.04,1.57,0),
      new THREE.Vector3(-.69,1.79,0),
    ]);
    mesh(new THREE.TubeGeometry(loop,100,.085,18,false),materials.handle);
    mesh(new THREE.CylinderGeometry(.95,.95,.055,128),materials.rim,-1.65);
  } else {
    // Sublimation squeeze: an uninterrupted white cylinder and a closed,
    // fully pink flip-top lid, not a white tray with a straw and a carry loop.
    mesh(new THREE.CylinderGeometry(.90,.88,3.05,120,1,true),materials.body,-.03);
    const base=mesh(new THREE.CircleGeometry(.88,120),materials.rim,-1.555);
    base.rotation.x=Math.PI/2;
    mesh(new THREE.LatheGeometry([
      new THREE.Vector2(.91,1.46),
      new THREE.Vector2(.975,1.485),
      new THREE.Vector2(1,1.53),
      new THREE.Vector2(1.005,1.68),
      new THREE.Vector2(.99,1.78),
      new THREE.Vector2(.94,1.86),
      new THREE.Vector2(.82,1.93),
      new THREE.Vector2(.66,1.965),
      new THREE.Vector2(0,1.965),
    ],120),materials.handle);
    // Short drinking spout with its small hinged flip cover.
    mesh(new THREE.CylinderGeometry(.105,.15,.18,48),materials.handle,2.045).position.x=.45;
    const flap=mesh(new THREE.SphereGeometry(.20,32,16),materials.handle,2.035);
    flap.position.x=-.36;flap.scale.set(1.15,.23,.80);
  }
  // Soft contact shadow: the product should appear grounded like a studio photograph.
  const shadowCanvas=document.createElement("canvas");shadowCanvas.width=128;shadowCanvas.height=128;
  const shadowCtx=shadowCanvas.getContext("2d");
  if(shadowCtx){
    const halo=shadowCtx.createRadialGradient(64,64,8,64,64,62);
    halo.addColorStop(0,"rgba(37,23,40,.31)");halo.addColorStop(.38,"rgba(45,31,51,.19)");halo.addColorStop(1,"rgba(45,31,51,0)");
    shadowCtx.fillStyle=halo;shadowCtx.fillRect(0,0,128,128);
    const shadowMap=new THREE.CanvasTexture(shadowCanvas);
    const shadowMaterial=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const lowest=kind==="porcelana"?-1.38:kind==="squeeze"||kind==="garrafa"?-1.67:-1.55;
    const shadow=mesh(new THREE.PlaneGeometry(3.5,2.6),shadowMaterial,lowest);
    shadow.rotation.x=-Math.PI/2;
    group.userData["shadowMap"]=shadowMap;group.userData["shadowMaterial"]=shadowMaterial;
  }
  return { group, materials };
}

function paintPoster(ctx: CanvasRenderingContext2D, width: number, height: number, scene: PosterScene, background?: HTMLImageElement | null) {
  if (background?.complete && background.naturalWidth && background.naturalHeight) {
    // Cover the whole frame without stretching an uploaded/AI-generated photo.
    const scale=Math.max(width/background.naturalWidth,height/background.naturalHeight);
    const cropWidth=width/scale,cropHeight=height/scale;
    ctx.drawImage(background,(background.naturalWidth-cropWidth)/2,(background.naturalHeight-cropHeight)/2,cropWidth,cropHeight,0,0,width,height);
    return;
  }
  const palette = scene === "escuro" ? ["#140d20", "#32203e", "#1c1127"] : scene === "lilas" ? ["#f8e8f7", "#d5b9ea", "#f4dbe9"] : ["#ffffff", "#f4edf5", "#e2d7eb"];
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,palette[0]!);gradient.addColorStop(.58,palette[1]!);gradient.addColorStop(1,palette[2]!);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  const glow=ctx.createRadialGradient(width*.5,height*.43,20,width*.5,height*.48,width*.63);
  glow.addColorStop(0,scene==="escuro"?"#b58ee433":"#ffffffb9");glow.addColorStop(1,"#ffffff00");
  ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
}

function streamMime() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(type=>MediaRecorder.isTypeSupported(type)) ?? "";
}

export const GlossyProductPreview = forwardRef<PreviewHandle, Props>(function GlossyProductPreview(props, ref) {
  const hostRef=useRef<HTMLDivElement>(null);
  const worldRef=useRef<ThreeWorld|null>(null);
  const fallbackRef=useRef<FallbackWorld|null>(null);
  const artImageRef=useRef<HTMLImageElement|null>(null);
  const propsRef=useRef(props);propsRef.current=props;
  const backgroundImageRef=useRef<HTMLImageElement|null>(null);
  const recordingRef=useRef(false);
  const loadingRef=useRef(0);

  const withPoster = (format: PosterFormat, width: number, render: (ctx:CanvasRenderingContext2D,w:number,h:number)=>void) => {
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=format==="story"?Math.round(width*16/9):width;
    const ctx=canvas.getContext("2d");if(!ctx)return canvas;
    paintPoster(ctx,canvas.width,canvas.height,propsRef.current.scene,backgroundImageRef.current);
    render(ctx,canvas.width,canvas.height);
    return canvas;
  };

  const drawThree = (ctx:CanvasRenderingContext2D,w:number,h:number) => {
    const world=worldRef.current;if(!world)return;
    world.renderer.render(world.scene,world.camera);
    // Leave breathing room around the porcelain; centered for feed and story.
    const cover=Math.min(w*.94,h*.75),x=(w-cover)/2,y=(h-cover)/2+(h> w?h*.035:0);
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(world.renderer.domElement,x,y,cover,cover);
  };

  useImperativeHandle(ref,()=>({
    capture(format) {
      const world=worldRef.current;
      if(!world){
        // Sem WebGL, a foto sai do desenho 2D de reserva.
        const fb=fallbackRef.current;
        if(!fb)return "";
        if(propsRef.current.backgroundUrl&&!backgroundImageRef.current)throw Error("Aguarde o cenário terminar de carregar.");
        const poster=withPoster(format,2400,(ctx,w,h)=>fb.drawInto(ctx,w,h));
        return poster.toDataURL("image/png");
      }
      if(propsRef.current.backgroundUrl&&!backgroundImageRef.current)throw Error("Aguarde o cenário terminar de carregar.");
      // Export a real high-resolution render instead of enlarging the small
      // interactive preview. Fixed pixel ratio prevents huge DPR*size buffers.
      const width=2400,prevSize=new world.three.Vector2();world.renderer.getSize(prevSize);
      const prevPixelRatio=world.renderer.getPixelRatio();
      const prevAspect=world.camera.aspect;
      const oldPosition=world.camera.position.clone();
      const oldTarget=world.controls.target.clone();
      const oldAngles=world.mugs.map(mug=>mug.rotation.y);
      const oldPositions=world.mugs.map(mug=>mug.position.clone());
      try {
        const {kind,two}=propsRef.current;
        const tall=kind!=="porcelana";
        world.controls.target.set(0,0,0);
        if(!two) {
          world.mugs.forEach((mug)=>{
            mug.position.set(0,0,0);
            mug.rotation.y=FRONT_ROTATION; // Alinhamento frontal reto ("para frente que é o certo")
          });
          world.camera.position.set(0, tall?0.95:0.38, tall?7.0:5.6);
        } else {
          world.mugs.forEach((mug,i)=>{
            mug.position.set(i===0?-1.45:1.45, 0, i===0?0.15:-0.15);
            mug.rotation.y=i===0?FRONT_ROTATION:FRONT_ROTATION+Math.PI; // Caneca 1 de frente reta; caneca 2 mostrando o verso
          });
          world.camera.position.set(0, tall?1.05:0.45, tall?9.0:7.6);
        }
        world.controls.update();
        world.renderer.setPixelRatio(1);
        world.renderer.setSize(width,width,false);world.camera.aspect=1;world.camera.updateProjectionMatrix();
        const poster=withPoster(format,width,drawThree);
        return poster.toDataURL("image/png");
      } finally {
        world.mugs.forEach((mug,i)=>{
          mug.rotation.y=oldAngles[i]!;
          if(oldPositions[i])mug.position.copy(oldPositions[i]!);
        });
        world.camera.position.copy(oldPosition);
        world.controls.target.copy(oldTarget);
        world.renderer.setPixelRatio(prevPixelRatio);
        world.renderer.setSize(prevSize.x,prevSize.y,false);
        world.camera.aspect=prevAspect;world.camera.updateProjectionMatrix();
        world.controls.update();
      }
    },
    reset() {
      const w=worldRef.current;
      if(w){
        w.controls.target.set(0,0,0);
        w.mugs.forEach((g,i)=>{
          g.position.set(propsRef.current.two?(i===0?-1.75:1.75):0, 0, 0);
          g.rotation.y=FRONT_ROTATION+(propsRef.current.two?(i===0?0:Math.PI):0);
        });
        const tall=propsRef.current.kind!=="porcelana";
        w.camera.position.set(0, tall?1.05:0.38, propsRef.current.two?7.6:(tall?7.0:5.6));
        w.controls.update();
        return;
      }
      const fb=fallbackRef.current;
      if(fb){fb.angle=0;fb.draw();}
    },
    async record({format,soundtrack,narration,onProgress}) {
      const world=worldRef.current;
      if(!world){
        if(fallbackRef.current)throw Error("O vídeo 360° precisa da visualização 3D. Ative a aceleração de hardware do navegador e abra o mockup de novo.");
        throw Error("Aguarde a caneca carregar.");
      }
      if(propsRef.current.backgroundUrl&&!backgroundImageRef.current)throw Error("Aguarde o cenário terminar de carregar.");
      if(recordingRef.current)throw Error("Já existe uma gravação em andamento.");
      const mime=streamMime();if(!mime)throw Error("Este navegador não permite gravar vídeo. Tente abrir no Chrome ou Edge.");
      recordingRef.current=true;
      const duration=8000;
      const priorSize=new world.three.Vector2();world.renderer.getSize(priorSize);
      const prevAspect=world.camera.aspect;
      const oldAngles=world.mugs.map(g=>g.rotation.y);
      let soundContext:AudioContext|null=null;
      let soundSource:AudioBufferSourceNode|null=null;
      let musicNodes:OscillatorNode[]=[];
      let raf=0;
      try{
        world.renderer.setSize(900,900,false);world.camera.aspect=1;world.camera.updateProjectionMatrix();
        const poster=withPoster(format,1080,()=>{});
        const context=poster.getContext("2d");if(!context)throw Error("Não foi possível criar o vídeo.");
        const media=poster.captureStream(30);
        if((narration||soundtrack)&&typeof AudioContext!=="undefined") {
          soundContext=new AudioContext();await soundContext.resume();
          const destination=soundContext.createMediaStreamDestination();
          if(narration) {
            const buffer=await soundContext.decodeAudioData(await narration.arrayBuffer());
            soundSource=soundContext.createBufferSource();soundSource.buffer=buffer;
            const gain=soundContext.createGain();gain.gain.value=1;soundSource.connect(gain).connect(destination);
          }
          if(soundtrack) {
            // Original short chime: light arpeggio plus soft harmony, synthesized locally.
            const notes=[523.25,659.25,783.99,659.25,587.33,698.46,880,783.99,659.25,783.99,987.77,880,783.99,659.25,587.33,523.25];
            const firstBeat=soundContext.currentTime+.08;
            notes.forEach((frequency,i)=>{
              const osc=soundContext!.createOscillator(),volume=soundContext!.createGain();
              const when=firstBeat+i*.49;
              osc.type="sine";osc.frequency.value=frequency;
              volume.gain.setValueAtTime(0,when);
              volume.gain.linearRampToValueAtTime(.023,when+.035);
              volume.gain.exponentialRampToValueAtTime(.0001,when+.44);
              osc.connect(volume).connect(destination);musicNodes.push(osc);
              osc.start(when);osc.stop(when+.46);
            });
          }
          destination.stream.getAudioTracks().forEach(track=>media.addTrack(track));
        }
        const recorder=new MediaRecorder(media,{mimeType:mime,videoBitsPerSecond:4_200_000});
        const chunks:BlobPart[]=[];
        const done=new Promise<Blob>((resolve,reject)=>{
          recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
          recorder.onerror=()=>reject(Error("Não foi possível gravar o vídeo."));
          recorder.onstop=()=>resolve(new Blob(chunks,{type:mime.split(";")[0] ?? "video/webm"}));
        });
        const start=performance.now();
        const frame=(now:number)=>{
          const progress=Math.min(1,(now-start)/duration);
          world.mugs.forEach((group,index)=>{group.rotation.y=oldAngles[index]!+progress*Math.PI*2;});
          paintPoster(context,poster.width,poster.height,propsRef.current.scene,backgroundImageRef.current);
          drawThree(context,poster.width,poster.height);
          onProgress(Math.round(progress*100));
          if(progress<1)raf=requestAnimationFrame(frame);
          else if(recorder.state!=="inactive")recorder.stop();
        };
        recorder.start(250);soundSource?.start();
        raf=requestAnimationFrame(frame);
        return await done;
      } finally {
        cancelAnimationFrame(raf);try{soundSource?.stop();}catch{}musicNodes.forEach(osc=>{try{osc.stop();}catch{}});
        if(soundContext)void soundContext.close();
        world.mugs.forEach((g,i)=>g.rotation.y=oldAngles[i]!);
        world.renderer.setSize(priorSize.x,priorSize.y,false);world.camera.aspect=prevAspect;world.camera.updateProjectionMatrix();
        recordingRef.current=false;
      }
    },
  }));

  useEffect(()=>{
    backgroundImageRef.current=null;
    if(!props.backgroundUrl)return;
    let cancelled=false;
    const img=new Image();
    img.onload=()=>{if(!cancelled)backgroundImageRef.current=img;};
    img.src=props.backgroundUrl;
    return()=>{cancelled=true;};
  },[props.backgroundUrl]);

  useEffect(()=>{
    const host=hostRef.current;if(!host)return;
    let stopped=false,frame=0,observer:ResizeObserver|null=null;
    // Reserva 2D quando o WebGL não abre neste dispositivo: desenha a
    // caneca com a arte no canvas 2D em vez de deixar o painel em branco.
    const startFallback=()=>{
      if(stopped)return;
      const canvas=document.createElement("canvas");
      host.appendChild(canvas);
      const ctx=canvas.getContext("2d");
      if(!ctx){
        // Nem o 2D abriu: avisa com texto escuro, legível no fundo claro.
        const note=document.createElement("p");
        note.textContent="A visualização da caneca não abriu neste dispositivo. Tente abrir no Chrome ou Edge.";
        note.style.cssText="color:#4b3358;padding:24px 18px;font:700 14px Manrope,sans-serif;text-align:center";
        host.appendChild(note);
        return;
      }
      const fb:FallbackWorld={
        canvas,
        angle:0,
        zoom:1.125,
        draw:()=>{},
        drawInto:(c,w,h)=>paintFallbackProduct(c,w,h,{kind:propsRef.current.kind,colors:propsRef.current.colors,art:artImageRef.current,angle:0,zoom:fb.zoom,two:propsRef.current.two}),
      };
      fb.draw=()=>{
        const dpr=Math.min(2,window.devicePixelRatio||1),w=host.clientWidth,h=host.clientHeight;
        if(!w||!h)return;
        if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+"px";canvas.style.height=h+"px";}
        ctx.setTransform(dpr,0,0,dpr,0,0);
        ctx.clearRect(0,0,w,h);
        paintFallbackProduct(ctx,w,h,{kind:propsRef.current.kind,colors:propsRef.current.colors,art:artImageRef.current,angle:fb.angle,zoom:fb.zoom,two:propsRef.current.two});
      };
      fallbackRef.current=fb;
      observer=new ResizeObserver(fb.draw);observer.observe(host);
      let oldX:number|null=null;
      canvas.addEventListener("pointerdown",e=>{oldX=e.clientX;canvas.setPointerCapture(e.pointerId)});
      canvas.addEventListener("pointermove",e=>{if(oldX===null)return;fb.angle+=(e.clientX-oldX)*.015;oldX=e.clientX;fb.draw()});
      canvas.addEventListener("pointerup",()=>oldX=null);
      canvas.addEventListener("pointercancel",()=>oldX=null);
      canvas.addEventListener("wheel",e=>{e.preventDefault();fb.zoom=Math.max(.6,Math.min(2.2,fb.zoom*(e.deltaY<0?1.1:.9)));fb.draw()},{passive:false});
      const tick=()=>{if(stopped)return;frame=requestAnimationFrame(tick);if(propsRef.current.spinning){fb.angle+=.008;fb.draw();}};tick();fb.draw();
    };
    const init=async()=>{
      let THREE:ThreeLib;
      let OrbitControls:typeof import("three/addons/controls/OrbitControls.js").OrbitControls;
      let RoomEnvironment:typeof import("three/addons/environments/RoomEnvironment.js").RoomEnvironment;
      let RectAreaLightUniformsLib:typeof import("three/addons/lights/RectAreaLightUniformsLib.js").RectAreaLightUniformsLib;
      try{
        THREE=await import("three");
        [{OrbitControls},{RoomEnvironment},{RectAreaLightUniformsLib}]=await Promise.all([
          import("three/addons/controls/OrbitControls.js"),
          import("three/addons/environments/RoomEnvironment.js"),
          import("three/addons/lights/RectAreaLightUniformsLib.js"),
        ]);
      }catch{startFallback();return;}
      if(stopped)return;
      let renderer:import("three").WebGLRenderer;
      try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});}
      catch{startFallback();return;}
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      // Keep uploaded artwork in its original sRGB color values. Tone mapping
      // was compressing highlights and making pale prints look almost white.
      renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.toneMappingExposure=1;
      host.appendChild(renderer.domElement);
      const scene=new THREE.Scene();
      const pmrem=new THREE.PMREMGenerator(renderer);const room=new RoomEnvironment();const env=pmrem.fromScene(room,.05).texture;
      scene.environment=env;room.dispose();pmrem.dispose();
      // Softer studio lights reveal the artwork without blowing out its whites.
      // The porcelain remains glossy through its physical clearcoat material.
      scene.add(new THREE.HemisphereLight(0xffffff,0xb8abc0,.38));
      const key=new THREE.DirectionalLight(0xffffff,.82);key.position.set(-4,7,6);scene.add(key);
      const edge=new THREE.DirectionalLight(0xe5d5fa,.28);edge.position.set(5,3,-5);scene.add(edge);
      const fill=new THREE.DirectionalLight(0xffffff,.16);fill.position.set(3,1,6);scene.add(fill);
      // Softboxes create visible porcelain highlights without overexposing
      // the printed artwork or washing out pastel colors.
      RectAreaLightUniformsLib.init();
      const leftSoftbox=new THREE.RectAreaLight(0xffffff,2.2,1.5,4.2);
      leftSoftbox.position.set(-3.2,1.4,3.5);leftSoftbox.lookAt(0,0,0);scene.add(leftSoftbox);
      const rightSoftbox=new THREE.RectAreaLight(0xffffff,1.5,1.1,3.8);
      rightSoftbox.position.set(3.1,1.1,2.8);rightSoftbox.lookAt(0,0,0);scene.add(rightSoftbox);
      const topSoftbox=new THREE.RectAreaLight(0xffffff,1.8,3.4,1.2);
      topSoftbox.position.set(0,3.8,1.1);topSoftbox.lookAt(0,0,0);scene.add(topSoftbox);
      const camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.set(0,0.38,5.6);
      const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableDamping=true;controls.minDistance=5;controls.maxDistance=12;controls.target.set(0,0,0);controls.update();controls.saveState();
      worldRef.current={three:THREE,renderer,scene,camera,controls,mugs:[],ceramic:[],environment:env,disposeEnv:()=>env.dispose()};
      const resize=()=>{if(!host.clientWidth||!host.clientHeight)return;const width=host.clientWidth,height=host.clientHeight;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();};
      observer=new ResizeObserver(resize);observer.observe(host);resize();
      rebuild();updateTexture();
      const tick=()=>{if(stopped)return;frame=requestAnimationFrame(tick);const w=worldRef.current;if(!w)return;
        if(propsRef.current.spinning&&!recordingRef.current)w.mugs.forEach(g=>g.rotation.y+=.006);
        controls.update();if(!recordingRef.current)renderer.render(scene,camera);
      };tick();
    };
    void init();
    return()=>{stopped=true;cancelAnimationFrame(frame);observer?.disconnect();const w=worldRef.current;worldRef.current=null;
      fallbackRef.current=null;
      if(w){w.controls.dispose();w.texture?.dispose();w.disposeEnv?.();w.mugs.forEach(group=>{group.traverse(obj=>{if(obj instanceof w.three.Mesh)obj.geometry.dispose();});(group.userData["shadowMap"] as import("three").Texture|undefined)?.dispose();(group.userData["shadowMaterial"] as import("three").Material|undefined)?.dispose();});w.renderer.dispose();w.renderer.forceContextLoss();w.renderer.domElement.remove();}
      host.replaceChildren();
    };
  },[]);

  const rebuild=()=>{
    const w=worldRef.current;if(!w)return;
    for(const group of w.mugs){w.scene.remove(group);group.traverse(obj=>{if(obj instanceof w.three.Mesh)obj.geometry.dispose();});(group.userData["shadowMap"] as import("three").Texture|undefined)?.dispose();(group.userData["shadowMaterial"] as import("three").Material|undefined)?.dispose();}
    for(const material of w.ceramic){material.body.dispose();material.handle.dispose();material.interior.dispose();material.rim.dispose();}
    w.mugs=[];w.ceramic=[];
    const {kind,two,colors}=propsRef.current;
    for(let i=0;i<(two?2:1);i++){
      const {group,materials}=createMug(w.three,kind,colors);
      group.position.x=two?(i===0?-1.75:1.75):0;
      // A arte fica de frente; com dois produtos o segundo mostra o verso.
      group.rotation.y=FRONT_ROTATION+(two&&i===1?Math.PI:0);
      if(two)group.scale.setScalar(.90);
      w.scene.add(group);w.mugs.push(group);w.ceramic.push(materials);
    }
    const narrow=(hostRef.current?.clientWidth??600)/Math.max(1,hostRef.current?.clientHeight??350)<1.4;
    const tall=kind!=="porcelana";
    w.camera.position.set(0,tall?1.05:0.38,two?(narrow?9.2:7.6):tall?7.0:5.6);
    w.controls.target.set(0,0,0);w.controls.update();
    updateColors();updateTexture();
  };

  const updateColors=()=>{
    const w=worldRef.current;if(!w)return;const c=propsRef.current.colors;
    w.ceramic.forEach(m=>{
      m.handle.color.set(c.handle);m.rim.color.set(c.rim);m.interior.color.set(c.interior);
    });
  };

  const updateTexture=()=>{
    const w=worldRef.current;if(!w)return;
    const {artUrl,colors,kind,printWidthCm,diameterCm}=propsRef.current;
    const requestId=++loadingRef.current;
    const paint=(image?:HTMLImageElement)=>{
      if(requestId!==loadingRef.current||worldRef.current!==w)return;
      // A sharper wrap texture matters when the user exports a 2400 px photo.
      // Respect older GPUs that cannot allocate the full 3072 px texture.
      const textureWidth=Math.min(3072,w.renderer.capabilities.maxTextureSize);
      const canvas=document.createElement("canvas");canvas.width=textureWidth;canvas.height=textureWidth/2;
      const ctx=canvas.getContext("2d");if(!ctx)return;
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
      // White porcelain should read as clean neutral white, not pink-grey.
      // Other product bodies retain their previous base-color treatment.
      ctx.fillStyle=colors.body.toLowerCase()==="#ffffff"?(kind==="porcelana"?"#ffffff":"#f7f4f6"):colors.body;
      ctx.fillRect(0,0,canvas.width,canvas.height);
      if(image){
        // The artwork reaches the porcelain's top/bottom but leaves the
        // physical print-free area around the handle (+X / UV u=.25).
        // Keep the true art width relative to the mug's circumference.
        const wrap=kind==="porcelana"?porcelainWrapLayout(printWidthCm,diameterCm):null;
        const coverage=wrap?.coverage??(kind==="squeeze"?1:kind==="copo"?.82:kind==="garrafa"?Math.min(1,printWidthCm/(Math.PI*diameterCm)):.77);
        const artWidth=canvas.width*coverage;
        // These heights are proportional to the texture, never fixed pixels:
        // at 3072px the old 780px bottle image covered only half the body.
        // On the bottle, artwork now reaches both edges of its printable barrel.
        const artHeight=kind==="copo"?canvas.height*(760/1024):canvas.height;
        const y=(canvas.height-artHeight)/2;
        // The wrap crosses the UV seam at U=0/1, opposite the white handle gap.
        const left=wrap?wrap.startU*canvas.width:canvas.width*.75-artWidth/2;
        ctx.save();
        // Preserve the original colors of portraits, skin and digital papers.
        // Artificial contrast/saturation turned real photos orange and harsh.
        // Lighting and the porcelain material supply gloss, not a bitmap filter.
        ctx.filter="none";
        ctx.drawImage(image,left,y,artWidth,artHeight);
        ctx.drawImage(image,left-canvas.width,y,artWidth,artHeight);
        ctx.drawImage(image,left+canvas.width,y,artWidth,artHeight);
        ctx.restore();
      }
      // Do not paint white reflection streaks into the artwork texture:
      // they fade pinks, lilacs and other light colors. Gloss comes from the
      // porcelain clearcoat and studio reflections in the 3D material instead.
      if(!image){
        const reflection=ctx.createLinearGradient(0,0,canvas.width,0);
        reflection.addColorStop(0,"#ffffff20");
        reflection.addColorStop(.08,"#ffffff38");
        reflection.addColorStop(.19,"#30233b12");
        reflection.addColorStop(.36,"#170c2618");
        reflection.addColorStop(.57,"#ffffff28");
        reflection.addColorStop(.76,"#21172e10");
        reflection.addColorStop(.92,"#ffffff38");
        reflection.addColorStop(1,"#ffffff20");
        ctx.fillStyle=reflection;ctx.fillRect(0,0,canvas.width,canvas.height);
      }
      const tex=new w.three.CanvasTexture(canvas);tex.colorSpace=w.three.SRGBColorSpace;tex.anisotropy=w.renderer.capabilities.getMaxAnisotropy();
      w.texture?.dispose();w.texture=tex;
      // Printed artwork must not be lit like white ceramic: direct and
      // environment lighting were washing out pale pinks and lilacs.
      // Render the print through the emissive channel at its original sRGB
      // values, then let the physical clearcoat add only the porcelain gloss.
      w.ceramic.forEach(m=>{
        if(image){
          m.body.map=null;
          m.body.color.set("#000000");
          m.body.emissive.set("#ffffff");
          m.body.emissiveMap=tex;
          m.body.emissiveIntensity=1;
          // Brilho da porcelana também na área da arte: o reflexo do
          // ambiente e o verniz voltam a aparecer sem apagar as cores
          // (a arte continua no canal emissivo, com as cores originais).
          m.body.envMapIntensity=1.1;
          m.body.roughness=0.14;
          m.body.clearcoat=1;
          m.body.clearcoatRoughness=0.035;
        }else{
          m.body.map=tex;
          m.body.emissiveMap=null;
          m.body.emissive.set("#000000");
          m.body.emissiveIntensity=0;
          m.body.color.set(colors.body);
          m.body.envMapIntensity=1.8;
          m.body.roughness=0.055;
          m.body.clearcoat=1;
          m.body.clearcoatRoughness=0.012;
        }
        m.body.needsUpdate=true;
      });
    };
    if(!artUrl){paint();return;}
    const image=new Image();image.onload=()=>paint(image);image.onerror=()=>paint();image.src=artUrl;
  };

  // A arte da reserva 2D: carrega a mesma imagem do mockup 3D.
  useEffect(()=>{
    const url=props.artUrl;
    if(!url){artImageRef.current=null;fallbackRef.current?.draw();return;}
    const img=new Image();
    img.onload=()=>{artImageRef.current=img;fallbackRef.current?.draw();};
    img.onerror=()=>{artImageRef.current=null;fallbackRef.current?.draw();};
    img.src=url;
  },[props.artUrl]);

  useEffect(()=>{rebuild();fallbackRef.current?.draw();},[props.kind,props.two]);
  useEffect(()=>{updateTexture();fallbackRef.current?.draw();},[props.artUrl,props.colors.body,props.printWidthCm,props.diameterCm]);
  useEffect(()=>{updateColors();fallbackRef.current?.draw();},[props.colors]);

  return <div ref={hostRef} className="wm2-product-canvas" role="img" aria-label="Mockup giratório de produto brilhante com a arte aplicada"/>;
});
