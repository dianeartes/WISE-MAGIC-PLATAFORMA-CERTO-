import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { MugBody, MugColors, PrintSpec } from "@/lib/mug/models";

export type MugPreviewHandle = { capture: () => string; reset: () => void };
type Props = { artUrl: string; body: MugBody; spec: PrintSpec; colors: MugColors; spinning: boolean; zoom: number };

export const MugPreview = forwardRef<MugPreviewHandle, Props>(function MugPreview(props, ref) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeRef = useRef<{
    scene: import("three").Scene;
    camera: import("three").PerspectiveCamera;
    renderer: import("three").WebGLRenderer;
    group: import("three").Group;
    bodyMaterial: import("three").MeshPhysicalMaterial;
    ceramic: Record<"handle" | "interior" | "rim", import("three").MeshPhysicalMaterial>;
    controls: import("three/addons/controls/OrbitControls.js").OrbitControls;
    texture?: import("three").Texture;
  } | null>(null);
  const fallbackRef = useRef<{ draw: () => void; angle: number; zoom: number } | null>(null);
  const latestRef = useRef(props);
  latestRef.current = props;

  useImperativeHandle(ref, () => ({
    capture() {
      const el = canvasRef.current;
      if (!el) return "";
      const t = threeRef.current;
      if (t) {
        t.group.rotation.y = 0.55;
        t.renderer.render(t.scene, t.camera);
      }
      else fallbackRef.current?.draw();
      const result = document.createElement("canvas");
      result.width = 1400; result.height = 1400;
      const ctx = result.getContext("2d");
      if (!ctx) return "";
      const gradient = ctx.createLinearGradient(0, 0, 1400, 1400);
      gradient.addColorStop(0, "#f8edf8"); gradient.addColorStop(1, "#e5d6f5");
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1400, 1400);
      ctx.fillStyle = "#ffffff85";
      ctx.beginPath(); ctx.ellipse(700, 660, 485, 505, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(el, 190, 100, 1020, 1200);
      return result.toDataURL("image/png");
    },
    reset() {
      if (threeRef.current) { threeRef.current.controls.reset(); threeRef.current.group.rotation.y = 0; }
      if (fallbackRef.current) { fallbackRef.current.angle = 0; fallbackRef.current.draw(); }
    },
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stopped = false;
    let frame = 0;
    let observer: ResizeObserver | null = null;
    const init = async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
      if (stopped) return;
      let renderer: import("three").WebGLRenderer;
      try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); }
      catch { startFallback(); return; }
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.75;
      host.appendChild(renderer.domElement);
      canvasRef.current = renderer.domElement;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      camera.position.set(-3.0, 1.6, 5.2);
      scene.add(new THREE.AmbientLight(0xffffff, 2.8));
      const key = new THREE.DirectionalLight(0xffffff, 4.5);key.position.set(-4, 8, 7);scene.add(key);
      const fill = new THREE.DirectionalLight(0xffe2f7, 2.5);fill.position.set(6, 2, -4);scene.add(fill);
      const group = new THREE.Group();
      group.position.set(-0.35, 0, 0);
      scene.add(group);
      const bodyMaterial = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.12, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.05, reflectivity: 1.0 });
      const colored = (c: string) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.08, reflectivity: 0.9, side: THREE.DoubleSide });
      const ceramic = { handle: colored(latestRef.current.colors.handle), interior: colored(latestRef.current.colors.interior), rim: colored(latestRef.current.colors.rim) };
      const side = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.045, 2.48, 120, 1, true), bodyMaterial);
      group.add(side);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.075, .065, 18, 120), ceramic.rim);rim.rotation.x = Math.PI / 2;rim.position.y = 1.23;group.add(rim);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.015, .94, .5, 120, 1, true), ceramic.interior);inner.position.y = 1.0;group.add(inner);
      const innerBottom = new THREE.Mesh(new THREE.CircleGeometry(.94, 120), ceramic.interior);innerBottom.rotation.x = -Math.PI / 2;innerBottom.position.y = .75;group.add(innerBottom);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.045, 1.01, .075, 120), ceramic.rim);foot.position.y = -1.235;group.add(foot);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.07, .85, 0), new THREE.Vector3(1.56, .91, 0),
        new THREE.Vector3(2.02, .58, 0), new THREE.Vector3(2.12, -.05, 0),
        new THREE.Vector3(1.94, -.72, 0), new THREE.Vector3(1.55, -.9, 0),
        new THREE.Vector3(1.05, -.82, 0),
      ]);
      const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, .165, 20, false), ceramic.handle);group.add(handle);
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.35, 90), new THREE.MeshBasicMaterial({color:0x6c526e, transparent:true, opacity:.13, depthWrite:false}));
      shadow.rotation.x = -Math.PI/2;shadow.position.y=-1.45;shadow.scale.set(1.33,.7,1);scene.add(shadow);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan=false;controls.enableDamping=true;controls.minDistance=3.5;controls.maxDistance=8.0;
      controls.target.set(0.35, 0, 0);
      threeRef.current = {scene,camera,renderer,group,bodyMaterial,ceramic,controls};
      const size = () => {const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();renderer.setSize(w,h,false);};
      observer = new ResizeObserver(size);observer.observe(host);size();
      const tick = () => {if(stopped)return;frame=requestAnimationFrame(tick);if(latestRef.current.spinning)group.rotation.y+=.004;controls.update();renderer.render(scene,camera);};tick();
      updateTexture();
    };
    const startFallback = () => {
      if (stopped) return;
      const canvas = document.createElement("canvas");host.appendChild(canvas);canvasRef.current=canvas;
      const ctx=canvas.getContext("2d");if(!ctx)return;
      const fb = {angle:0,zoom:1,draw:()=>{}};
      fb.draw = () => {
        const dpr=Math.min(2,window.devicePixelRatio||1),w=host.clientWidth,h=host.clientHeight;
        if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+"px";canvas.style.height=h+"px";}
        ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
        ctx.save();ctx.translate(w*.49,h*.5);const sc=Math.min(w/440,h/390)*fb.zoom;ctx.scale(sc,sc);
        ctx.fillStyle="#3d304528";ctx.beginPath();ctx.ellipse(0,157,140,21,0,0,Math.PI*2);ctx.fill();
        const c=latestRef.current.colors;
        const handle=()=>{ctx.save();ctx.scale(Math.cos(fb.angle),1);ctx.beginPath();ctx.moveTo(102,-95);ctx.bezierCurveTo(220,-103,219,-10,207,37);ctx.bezierCurveTo(194,123,131,109,98,88);ctx.lineWidth=31;ctx.strokeStyle=c.handle;ctx.lineCap="round";ctx.stroke();ctx.lineWidth=6;ctx.strokeStyle="#ffffff69";ctx.stroke();ctx.restore();};
        if(Math.sin(fb.angle)>0)handle();
        ctx.save();ctx.beginPath();ctx.moveTo(-108,-113);ctx.lineTo(108,-113);ctx.lineTo(103,113);ctx.bezierCurveTo(101,150,-102,150,-103,113);ctx.closePath();ctx.clip();ctx.fillStyle=c.body;ctx.fillRect(-110,-117,220,275);
        const img=artImageRef.current;
        if(img?.complete&&img.naturalWidth){for(let x=-105;x<106;x++){const theta=Math.asin(x/106);const u=((.5+(theta-fb.angle)/(2*Math.PI))%1+1)%1;const sx=Math.min(img.naturalWidth-2,Math.floor(u*(img.naturalWidth-2)));ctx.drawImage(img,sx,0,2,img.naturalHeight,x,-116,1.4,261);}}
        const shade=ctx.createLinearGradient(-108,0,108,0);shade.addColorStop(0,"#16101b55");shade.addColorStop(.23,"#ffffff08");shade.addColorStop(.5,"#ffffff40");shade.addColorStop(.8,"#ffffff00");shade.addColorStop(1,"#19101c66");ctx.fillStyle=shade;ctx.fillRect(-110,-116,220,270);ctx.restore();
        ctx.fillStyle=c.rim;ctx.beginPath();ctx.ellipse(0,-114,108,24,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=c.interior;ctx.beginPath();ctx.ellipse(0,-116,95,14,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#ffffff9a";ctx.lineWidth=8;ctx.beginPath();ctx.ellipse(0,-115,105,21,0,0,Math.PI*2);ctx.stroke();
        if(Math.sin(fb.angle)<=0)handle();ctx.restore();
      };
      fallbackRef.current=fb;
      observer=new ResizeObserver(fb.draw);observer.observe(host);
      let oldX:number|null=null;
      canvas.addEventListener("pointerdown",e=>{oldX=e.clientX;canvas.setPointerCapture(e.pointerId)});
      canvas.addEventListener("pointermove",e=>{if(oldX===null)return;fb.angle+=(e.clientX-oldX)*.015;oldX=e.clientX;fb.draw()});
      canvas.addEventListener("pointerup",()=>oldX=null);canvas.addEventListener("pointercancel",()=>oldX=null);
      const tick=()=>{if(stopped)return;frame=requestAnimationFrame(tick);if(latestRef.current.spinning){fb.angle+=.008;fb.draw();}};tick();fb.draw();
    };
    void init();
    return () => {stopped=true;cancelAnimationFrame(frame);observer?.disconnect();const t=threeRef.current;threeRef.current=null;fallbackRef.current=null;canvasRef.current=null;if(t){t.controls.dispose();t.texture?.dispose();t.renderer.dispose();t.renderer.forceContextLoss();t.renderer.domElement.remove();}else host.replaceChildren();};
  }, []);

  const artImageRef = useRef<HTMLImageElement | null>(null);
  const updateTexture = () => {
    const { artUrl, spec, body, colors } = latestRef.current;
    if (!artUrl) return;
    const image = new Image();
    image.onload = async () => {
      artImageRef.current = image;
      const t=threeRef.current;
      if(t){
        const THREE=await import("three");
        const surface=document.createElement("canvas");surface.width=2048;surface.height=1024;
        const ctx=surface.getContext("2d");if(!ctx)return;
        ctx.fillStyle=colors.body;ctx.fillRect(0,0,surface.width,surface.height);
        const destW = surface.width;
        const destH = surface.height;
        ctx.drawImage(image, 0, 0, destW, destH);
        t.texture?.dispose();const tex=new THREE.CanvasTexture(surface);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=t.renderer.capabilities.getMaxAnisotropy();t.texture=tex;t.bodyMaterial.map=tex;t.bodyMaterial.needsUpdate=true;
      }else fallbackRef.current?.draw();
    };
    image.src=artUrl;
  };

  useEffect(() => {updateTexture();}, [props.artUrl, props.spec.widthCm, props.spec.heightCm, props.body.diameterCm, props.body.heightCm]);
  useEffect(() => {
    const t=threeRef.current;
    if(t){t.ceramic.handle.color.set(props.colors.handle);t.ceramic.interior.color.set(props.colors.interior);t.ceramic.rim.color.set(props.colors.rim);}
    updateTexture();fallbackRef.current?.draw();
  }, [props.colors]);
  useEffect(() => {
    const t=threeRef.current;
    if(t){t.camera.position.setLength(Math.max(4.3,Math.min(9.3,props.zoom)));t.controls.update();}
    if(fallbackRef.current){fallbackRef.current.zoom=6.3/props.zoom;fallbackRef.current.draw();}
  }, [props.zoom]);

  return <div ref={hostRef} className="wm-mug-canvas" role="img" aria-label="Caneca giratória com sua estampa aplicada" />;
});
