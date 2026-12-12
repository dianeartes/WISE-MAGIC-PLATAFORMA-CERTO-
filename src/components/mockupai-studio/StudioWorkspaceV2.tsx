import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  Check, ChevronLeft, CircleHelp, Download, Expand, FileImage,
  FileText, Film, FolderArchive, ImagePlus, Layers, Mic2, Palette, Pause,
  Play, Plus, Redo2, RotateCcw, Sparkles, Trash2, Type, Undo2, UploadCloud,
  WandSparkles, X,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { ArtEditor, type ArtEditorHandle, type ArtSelection } from "./ArtEditor";
import { GlossyProductPreview, type PreviewHandle, type PosterFormat, type PosterScene, type ProductKind } from "./GlossyProductPreview";
import { DriveAssetPickerModal } from "./DriveAssetPickerModal";
import type { DriveItem } from "@/lib/drive/driveStorage";
import { generateNarration } from "@/lib/ai/narration.functions";
import { generateSalesNarrationText } from "@/lib/ai/narration-text.functions";
import { generateSceneBackground } from "@/lib/ai/scene.functions";
import { selectPortugueseVoice } from "@/lib/ai/browser-voices";
import { layoutArtworksA4, maxSameSizeArtworksA4 } from "@/lib/export/a4-layout";
import { fitOnPaper, setJpegDpi, setPngDpi } from "@/lib/export/units";
import { validateSpec, type MugBody, type MugColors, type PrintSpec } from "@/lib/mug/models";
import "./studio-v2.css";

type Tab = "arte" | "mockup" | "audio" | "video";
type FileAsset = { id:string; name:string; src:string };
type SheetArt = { id:string; label:string; dataUrl:string; editorJson:string; widthCm:number; heightCm:number; createdAt:number; sourceDpi?:number|null };
const PRODUCT_OPTIONS: Record<ProductKind,{label:string;description:string;body:MugBody;print:PrintSpec}> = {
  porcelana: {label:"Caneca de porcelana",description:"Cerâmica brilhosa • 325 ml",body:{diameterCm:8.2,heightCm:9.5,handleGapCm:4.5},print:{widthCm:23.8,heightCm:9,safetyCm:.3,bleedCm:0}},
  garrafa: {label:"Garrafa com alça",description:"Garrafa de sublimação com tampa",body:{diameterCm:7.5,heightCm:19,handleGapCm:.6},print:{widthCm:19,heightCm:15,safetyCm:.3,bleedCm:0}},
  squeeze: {label:"Squeeze com tampa rosa",description:"Squeeze branco com tampa colorida",body:{diameterCm:8.2,heightCm:16,handleGapCm:.6},print:{widthCm:20,heightCm:13,safetyCm:.3,bleedCm:0}},
  copo: {label:"Copo grande",description:"Copo alto personalizado",body:{diameterCm:8.6,heightCm:15,handleGapCm:.6},print:{widthCm:21,heightCm:13,safetyCm:.3,bleedCm:0}},
};
const DEFAULT_COLORS:MugColors={body:"#ffffff",handle:"#ffffff",interior:"#ffffff",rim:"#ffffff"};
const FONTS=["Georgia","Arial","Verdana","Trebuchet MS","Comic Sans MS","Times New Roman"];
const LIBRARY_NAME="wise-magic-user-elements-v2";
const PRINT_SHEET_NAME="wise-magic-a4-artworks-v1";

function triggerDownload(url:string,filename:string){
  if(!url)return;
  const a=document.createElement("a");a.href=url;a.download=filename;a.style.display="none";document.body.appendChild(a);a.click();a.remove();
}
function downloadBlob(blob:Blob,filename:string){const url=URL.createObjectURL(blob);triggerDownload(url,filename);setTimeout(()=>URL.revokeObjectURL(url),30000);}
function base64Blob(base64:string,mime:string){const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));return new Blob([bytes],{type:mime});}
function downloadPrintPng(dataUrl:string,format:"png"|"jpeg"){
  const bytes=Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",")+1)),c=>c.charCodeAt(0));
  const fixed=format==="png"?setPngDpi(bytes,300):setJpegDpi(bytes,300);
  downloadBlob(new Blob([new Uint8Array(fixed)],{type:format==="png"?"image/png":"image/jpeg"}),`wise-magic-arte-300dpi.${format==="png"?"png":"jpg"}`);
}
function lowSourceQualityNotice(dpi:number|null|undefined){
  return dpi!==null&&dpi!==undefined&&dpi<220
    ? `Arquivo em 300 DPI, mas uma imagem enviada tem cerca de ${dpi} DPI reais nesse tamanho. Para ficar nítida, envie a imagem original maior.`
    : null;
}
async function readImage(file:File):Promise<string>{
  return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error("Falha ao ler a imagem."));r.readAsDataURL(file);});
}
async function withLibrary<T>(mode:"readonly"|"readwrite",cb:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const req=indexedDB.open(LIBRARY_NAME,1);
    req.onupgradeneeded=()=>req.result.createObjectStore("elements",{keyPath:"id"});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;const tx=db.transaction("elements",mode);const op=cb(tx.objectStore("elements"));
      op.onsuccess=()=>resolve(op.result);op.onerror=()=>reject(op.error);tx.oncomplete=()=>db.close();
    };
  });
}
async function withSheetStore<T>(mode:"readonly"|"readwrite",cb:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const req=indexedDB.open(PRINT_SHEET_NAME,1);
    req.onupgradeneeded=()=>req.result.createObjectStore("artworks",{keyPath:"id"});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction("artworks",mode),op=cb(tx.objectStore("artworks"));
      op.onsuccess=()=>resolve(op.result);op.onerror=()=>reject(op.error);tx.oncomplete=()=>db.close();
    };
  });
}
function IconButton({label,children,onClick,disabled}:{label:string;children:ReactNode;onClick:()=>void;disabled?:boolean}){
  return <button className="wm2-icon-button" aria-label={label} title={label} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function StudioWorkspaceV2({ onClose, onBackToWiseMagic }: { onClose?: () => void; onBackToWiseMagic?: () => void } = {}){
  const handleBack = onClose || onBackToWiseMagic;
  const artRef=useRef<ArtEditorHandle>(null),previewRef=useRef<PreviewHandle>(null),inputRef=useRef<HTMLInputElement>(null),sceneInputRef=useRef<HTMLInputElement>(null);
  const uploadKind=useRef<"arte"|"elemento"|"fundo">("arte");
  const soundUrlRef=useRef<string|null>(null);
  const [tab,setTab]=useState<Tab>("arte");
  const [kind,setKind]=useState<ProductKind>("porcelana");
  const [spec,setSpec]=useState<PrintSpec>({...PRODUCT_OPTIONS.porcelana.print});
  const [colors,setColors]=useState<MugColors>({...DEFAULT_COLORS});
  const [texture,setTexture]=useState("");
  const [selection,setSelection]=useState<ArtSelection|null>(null);
  const [history,setHistory]=useState({undo:false,redo:false});
  // Editor já abre ampliado: a arte aparece maior para visualizar
  // melhor enquanto edita (só exibição — a medida real da arte,
  // 23,8 × 9 cm, a textura, a caneca e o download não mudam).
  const [fullEditor,setFullEditor]=useState(true);
  const [savingPhoto,setSavingPhoto]=useState(false);
  const [library,setLibrary]=useState<FileAsset[]>([]);
  const [sheetArts,setSheetArts]=useState<SheetArt[]>([]);
  const [selectedSheetIds,setSelectedSheetIds]=useState<string[]>([]);
  const [sheetCount,setSheetCount]=useState<1|3|4>(3);
  const [editingSheetId,setEditingSheetId]=useState<string|null>(null);
  const [text,setText]=useState("Um presente feito com amor ♡");
  const [textToolsOpen,setTextToolsOpen]=useState(false);
  const [textColor,setTextColor]=useState("#9b5c91");
  const [bgColor,setBgColor]=useState("#fffafd");
  const [spinning,setSpinning]=useState(true);
  const [two,setTwo]=useState(false);
  const [scene,setScene]=useState<PosterScene>("claro");
  const [sceneBackground,setSceneBackground]=useState("");
  const [sceneOrigin,setSceneOrigin]=useState<"enviado"|"ia"|null>(null);
  const [sceneStyle,setSceneStyle]=useState<"cozinha"|"madeira"|"natal"|"atelie"|"luxo">("cozinha");
  const [sceneDetail,setSceneDetail]=useState("");
  const [sceneGenerating,setSceneGenerating]=useState(false);
  const [format,setFormat]=useState<PosterFormat>("feed");
  const [paper,setPaper]=useState<"A4"|"A3"|"arte">("A4");
  const [mirror,setMirror]=useState(false);
  const [narrationText,setNarrationText]=useState("Sua caneca favorita pode ser única! Crie uma arte especial e transforme cada café em um momento cheio de carinho.");
  const [voice,setVoice]=useState<"Kore"|"Puck">("Kore");
  const [tone,setTone]=useState<"alegre"|"suave"|"comercial">("comercial");
  const [audioBlob,setAudioBlob]=useState<Blob|null>(null);
  const [audioUrl,setAudioUrl]=useState("");
  const [generating,setGenerating]=useState(false);
  const [generatingText,setGeneratingText]=useState(false);
  const [soundtrack,setSoundtrack]=useState(true);
  const [useVoice,setUseVoice]=useState(true);
  const [recording,setRecording]=useState(false);
  const [recordProgress,setRecordProgress]=useState(0);
  const [notice,setNotice]=useState("");
  const [isDriveModalOpen,setIsDriveModalOpen]=useState(false);

  const product=PRODUCT_OPTIONS[kind];
  const issues=validateSpec(spec,product.body);
  const dims=`${spec.widthCm.toLocaleString("pt-BR")} × ${spec.heightCm.toLocaleString("pt-BR")} cm`;
  const maxA4=maxSameSizeArtworksA4(spec.widthCm,spec.heightCm);

  useEffect(()=>{
    if(!notice)return;
    const id=setTimeout(()=>setNotice(""),5500);return()=>clearTimeout(id);
  },[notice]);
  useEffect(()=>{
    // Check if there is an art sent directly from the Drive
    const pendingArt = sessionStorage.getItem("wisemagic_pending_mockup_art");
    const pendingArtName = sessionStorage.getItem("wisemagic_pending_mockup_art_name");
    if (pendingArt) {
      sessionStorage.removeItem("wisemagic_pending_mockup_art");
      sessionStorage.removeItem("wisemagic_pending_mockup_art_name");
      const timer = setTimeout(async () => {
        try {
          await artRef.current?.addImage(pendingArt, true);
          setNotice(`Arte "${pendingArtName || "do Drive"}" aplicada na caneca com sucesso!`);
        } catch (e) {
          console.error("Falha ao aplicar arte pendente do Drive:", e);
        }
      }, 350);
      return () => clearTimeout(timer);
    }
  }, []);
  useEffect(()=>{
    void withLibrary<FileAsset[]>("readonly",store=>store.getAll()).then(items=>setLibrary(items)).catch(()=>{});
    void withSheetStore<SheetArt[]>("readonly",store=>store.getAll()).then(items=>{
      const sorted=items.sort((a,b)=>a.createdAt-b.createdAt);
      setSheetArts(sorted);setSelectedSheetIds(sorted.slice(0,3).map(item=>item.id));
    }).catch(()=>{});
    return()=>{if(soundUrlRef.current)URL.revokeObjectURL(soundUrlRef.current);};
  },[]);
  useEffect(()=>{
    const onKey=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement;
      if(target.closest("input,textarea,select")||target.isContentEditable)return;
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="z"){event.preventDefault();artRef.current?.undo();}
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="y"){event.preventDefault();artRef.current?.redo();}
      if(event.key==="Delete"||event.key==="Backspace")artRef.current?.removeSelected();
    };
    window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);
  },[]);

  const handleSelectDriveAsset = async (item: DriveItem, asBackground: boolean) => {
    try {
      await artRef.current?.addImage(item.url, asBackground);
      setIsDriveModalOpen(false);
      setNotice(
        asBackground
          ? `Arte "${item.title}" aplicada na caneca!`
          : `Elemento "${item.title}" adicionado à arte!`
      );
    } catch {
      setNotice("Não foi possível carregar a imagem do Drive.");
    }
  };

  const openPicker=(mode:"arte"|"elemento"|"fundo")=>{uploadKind.current=mode;inputRef.current?.click();};
  const addFiles=async(files:FileList|File[])=>{
    const items=Array.from(files);if(!items.length)return;
    const mode=uploadKind.current;
    for(const file of items){
      if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setNotice("Use imagens PNG, JPG ou WebP.");continue;}
      if(file.size>15*1024*1024){setNotice("Cada imagem deve ter no máximo 15 MB.");continue;}
      try{
        const src=await readImage(file);
        if(mode==="elemento"){
          const asset={id:crypto.randomUUID(),name:file.name,src};
          setLibrary(prev=>[asset,...prev]);
          void withLibrary("readwrite",store=>store.put(asset)).catch(()=>{});
          await artRef.current?.addImage(src);
        }else await artRef.current?.addImage(src,true);
        setNotice(mode==="elemento"?"Imagem adicionada como camada! Clique nela para mover, aumentar e diminuir.":"Seu papel foi aplicado como fundo da estampa!");
      }catch{setNotice("Não consegui abrir essa imagem. Tente outro arquivo.");}
    }
  };
  const chooseProduct=(next:ProductKind)=>{
    setKind(next);
    setSpec({...PRODUCT_OPTIONS[next].print});
    setColors({...DEFAULT_COLORS,...(next==="squeeze"?{handle:"#ff259b"}:{})});
    setNotice("Produto alterado. Ajuste as medidas conforme o gabarito do fornecedor antes de imprimir.");
  };
  const setCeramicColor=(part:keyof MugColors,value:string)=>setColors(prev=>({...prev,[part]:value}));
  const choosePhotoPreset=(next:PosterScene)=>{setScene(next);setSceneBackground("");setSceneOrigin(null);};
  const uploadPhotoBackground=async(files:FileList|null)=>{
    const file=files?.[0];if(!file)return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setNotice("Escolha uma foto PNG, JPG ou WebP para o cenário.");return;}
    if(file.size>12*1024*1024){setNotice("O cenário pode ter no máximo 12 MB.");return;}
    try{setSceneBackground(await readImage(file));setSceneOrigin("enviado");setNotice("Seu cenário foi aplicado à foto do mockup!");}
    catch{setNotice("Não foi possível abrir essa foto. Tente outra imagem.");}
  };
  const createPhotoScene=async()=>{
    if(sceneGenerating)return;
    setSceneGenerating(true);
    try{
      const result=await generateSceneBackground({data:{style:sceneStyle,format,detail:sceneDetail}});
      if(!result.ok){setNotice(result.message);return;}
      setSceneBackground(result.dataUrl);setSceneOrigin("ia");setNotice("Cenário criado! Sua arte continua intacta no produto.");
    }catch{setNotice("Não foi possível gerar o cenário agora.");}
    finally{setSceneGenerating(false);}
  };
  const addWords=()=>{artRef.current?.addText(text);setTextToolsOpen(false);setTab("arte");};
  const exportArt=(type:"png"|"jpeg"|"pdf")=>{
    if(issues.length){setNotice(issues[0]?.message??"Confira as medidas da arte.");return;}
    try{
      const data=artRef.current?.exportDataUrl(300,type==="jpeg"?"jpeg":"png",mirror);
      if(!data){setNotice("Aguarde o editor carregar.");return;}
      if(type!=="pdf")downloadPrintPng(data,type);
      else{
        const fit=fitOnPaper(spec.widthCm,spec.heightCm,paper,0,.5);
        if(!fit.fits){setNotice("A arte não cabe neste papel. Escolha A3 ou tamanho da arte.");return;}
        const w=fit.pageWidthCm*10,h=fit.pageHeightCm*10;
        const pdf=new jsPDF({orientation:fit.landscape?"landscape":"portrait",unit:"mm",format:[w,h],compress:true});
        pdf.addImage(data,"PNG",(w-spec.widthCm*10)/2,(h-spec.heightCm*10)/2,spec.widthCm*10,spec.heightCm*10);
        pdf.save("wise-magic-arte-para-impressao.pdf");
      }
      setNotice(lowSourceQualityNotice(artRef.current?.getMinimumImageDpi())??"Arte exportada em 300 DPI no tamanho escolhido!");
    }catch{setNotice("Não foi possível exportar a arte. Verifique as imagens enviadas.");}
  };
  const saveToA4Sheet=()=>{
    if(issues.length){setNotice(issues[0]?.message??"Confira as medidas da arte.");return;}
    const editor=artRef.current;
    if(!editor){setNotice("Aguarde o editor carregar.");return;}
    if(!editingSheetId&&sheetArts.length>=4){setNotice("A folha já tem quatro artes. Remova uma antes de adicionar outra.");return;}
    try{
      const dataUrl=editor.exportDataUrl(300,"png",mirror);
      if(!dataUrl)throw Error("Sem imagem");
      const existing=sheetArts.find(item=>item.id===editingSheetId);
      const artwork:SheetArt={
        id:existing?.id??crypto.randomUUID(),
        label:existing?.label??`Arte ${sheetArts.length+1}`,
        createdAt:existing?.createdAt??Date.now(),
        dataUrl,editorJson:editor.serialize(),widthCm:spec.widthCm,heightCm:spec.heightCm,
        sourceDpi:editor.getMinimumImageDpi(),
      };
      setSheetArts(prev=>existing?prev.map(item=>item.id===existing.id?artwork:item):[...prev,artwork]);
      if(!existing)setSelectedSheetIds(prev=>prev.length<sheetCount?[...prev,artwork.id]:prev);
      void withSheetStore("readwrite",store=>store.put(artwork)).catch(()=>setNotice("A arte entrou na folha, mas não foi possível guardá-la neste navegador."));
      setEditingSheetId(null);
      setNotice(lowSourceQualityNotice(artwork.sourceDpi)??`${artwork.label} guardada para a folha A4. Você pode montar a próxima.`);
    }catch{setNotice("Não foi possível guardar essa arte. Confira as imagens enviadas.");}
  };
  const startNewArtwork=()=>{
    if(!window.confirm("Começar outra arte? O desenho atual será limpo do editor. Guarde-o na folha A4 ou baixe o PNG antes de continuar."))return;
    artRef.current?.clear();setEditingSheetId(null);
    setNotice("Editor limpo. Envie um novo fundo, elementos e textos para criar outra arte.");
  };
  const editSheetArtwork=(item:SheetArt)=>{
    setSpec(prev=>({...prev,widthCm:item.widthCm,heightCm:item.heightCm}));
    setEditingSheetId(item.id);
    void artRef.current?.restore(item.editorJson);
    setNotice(`Editando ${item.label}. Clique em Atualizar na folha quando terminar.`);
  };
  const removeSheetArtwork=(item:SheetArt)=>{
    if(!window.confirm(`Remover ${item.label} da folha A4?`))return;
    setSheetArts(prev=>prev.filter(saved=>saved.id!==item.id));
    setSelectedSheetIds(prev=>prev.filter(id=>id!==item.id));
    if(editingSheetId===item.id)setEditingSheetId(null);
    void withSheetStore("readwrite",store=>store.delete(item.id)).catch(()=>{});
  };
  const exportSheetA4=()=>{
    if(sheetCount===1&&issues.length){setNotice(issues[0]?.message??"Confira as medidas da arte.");return;}
    try{
      const artworks=sheetCount===1?[
        {dataUrl:artRef.current?.exportDataUrl(300,"png",mirror)??"",widthCm:spec.widthCm,heightCm:spec.heightCm,sourceDpi:artRef.current?.getMinimumImageDpi()},
      ]:sheetArts.filter(item=>selectedSheetIds.includes(item.id));
      if(artworks.length!==sheetCount||artworks.some(item=>!item.dataUrl)){
        setNotice(`Guarde ${sheetCount} artes diferentes na folha antes de baixar o PDF.`);return;
      }
      const layout=layoutArtworksA4(artworks);
      if(!layout){setNotice("Essas artes não cabem na A4 em tamanho real. Para 20 × 9 cm, cabem até 3. Confira as medidas, sem reduzir a estampa.");return;}
      const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
      layout.forEach((place,i)=>{
        pdf.addImage(artworks[i]!.dataUrl,"PNG",place.xCm*10,place.yCm*10,place.widthCm*10,place.heightCm*10);
      });
      pdf.save(`wise-magic-${sheetCount}-artes-A4-para-sublimar.pdf`);
      const worstDpi=Math.min(...artworks.map(item=>item.sourceDpi??Infinity));
      setNotice(lowSourceQualityNotice(Number.isFinite(worstDpi)?worstDpi:null)??`Folha A4 pronta: ${sheetCount} arte${sheetCount>1?"s":""} no tamanho real, sem reduzir.`);
    }catch{setNotice("Não foi possível montar o PDF. Confira os arquivos guardados na folha.");}
  };
  const selectSheetArtwork=(id:string,checked:boolean)=>{
    if(checked&&!selectedSheetIds.includes(id)&&selectedSheetIds.length>=sheetCount){
      setNotice(`Escolha apenas ${sheetCount} artes. Desmarque uma antes de selecionar outra.`);return;
    }
    setSelectedSheetIds(prev=>{
      if(!checked)return prev.filter(savedId=>savedId!==id);
      if(prev.includes(id))return prev;
      if(prev.length>=sheetCount)return prev;
      return [...prev,id];
    });
  };
  const exportMockup=async()=>{
    if(savingPhoto)return;
    setSavingPhoto(true);
    try{
      // Com o editor ampliado, o card do mockup não está na tela e
      // o preview não existe: volta ao tamanho normal e espera o
      // preview montar, para o download nunca falhar em silêncio.
      if(!previewRef.current){
        setFullEditor(false);
        for(let i=0;i<120&&!previewRef.current;i++)await new Promise<void>((resolve)=>requestAnimationFrame(()=>resolve()));
      }
      // Espera a foto da caneca terminar de carregar antes de salvar,
      // para a foto não sair com o desenho de reserva (alça cortada).
      await previewRef.current?.ensurePhotoReady();
      const data=previewRef.current?.capture(format);if(data){triggerDownload(data,`wise-magic-mockup-${format}.png`);setNotice("Foto do mockup salva!");}}
    catch(error){setNotice(error instanceof Error?error.message:"Aguarde a prévia carregar e tente novamente.");}
    finally{setSavingPhoto(false);}
  };
  const createAudio=async()=>{
    if(!narrationText.trim()){setNotice("Digite o texto da narração primeiro.");return;}
    setGenerating(true);
    try{
      const result=await generateNarration({data:{text:narrationText,voice,tone}});
      if(!result.ok){setNotice(result.message);return;}
      const blob=base64Blob(result.audioBase64,"audio/wav");
      if(soundUrlRef.current)URL.revokeObjectURL(soundUrlRef.current);
      const url=URL.createObjectURL(blob);soundUrlRef.current=url;setAudioUrl(url);setAudioBlob(blob);
      setNotice("Narração criada! Ouça ou baixe o arquivo WAV.");
    }catch{setNotice("Não foi possível gerar a narração. Confira a conexão ou a configuração da IA.");}
    finally{setGenerating(false);}
  };
  const createNarrationText=async()=>{
    if(!texture){setNotice("Crie ou envie a arte da caneca primeiro, para a IA escrever a narração olhando para ela.");return;}
    setGeneratingText(true);
    try{
      const result=await generateSalesNarrationText({data:{imageDataUrl:texture,productLabel:product.label,tone}});
      if(!result.ok){setNotice(result.message);return;}
      setNarrationText(result.text);setAudioBlob(null);
      setNotice("Texto de venda criado pela IA olhando a sua arte! Você pode editar antes de gerar o áudio.");
    }catch{setNotice("Não foi possível criar o texto de venda. Confira a conexão ou a configuração da IA.");}
    finally{setGeneratingText(false);}
  };
  const browserPreview=()=>{
    if(!narrationText.trim()){setNotice("Digite o texto da narração primeiro.");return;}
    if(!("speechSynthesis" in window)){setNotice("Seu navegador não possui leitura de texto.");return;}
    speechSynthesis.cancel();
    const gender=voice==="Kore"?"feminina":"masculina";
    const selected=selectPortugueseVoice(speechSynthesis.getVoices(),gender);
    if(!selected){
      setNotice(`Não encontrei uma voz ${gender} em português identificável neste navegador. Confira as vozes instaladas no computador ou use a narração com IA.`);
      return;
    }
    const utterance=new SpeechSynthesisUtterance(narrationText);utterance.lang="pt-BR";
    utterance.rate=tone==="alegre"?1.12:tone==="suave"?.94:1.05;
    utterance.pitch=1;
    utterance.voice=selected;
    setNotice(`Prévia ${gender}: ${selected.name}.`);
    speechSynthesis.speak(utterance);
  };
  const createVideo=async()=>{
    setRecording(true);setRecordProgress(0);
    try{
      const blob=await previewRef.current?.record({format,soundtrack,...(useVoice&&audioBlob?{narration:audioBlob}:{}),onProgress:setRecordProgress});
      if(!blob||!blob.size)throw Error("A gravação não gerou um arquivo.");
      const extension=blob.type.includes("mp4")?"mp4":"webm";
      downloadBlob(blob,`wise-magic-comercial-360-${format}.${extension}`);
      setNotice("Vídeo de 8 segundos pronto para baixar!");
    }catch(error){setNotice(error instanceof Error?error.message:"Não foi possível gravar o vídeo.");}
    finally{setRecording(false);}
  };

  const removeAsset=(asset:FileAsset)=>{
    setLibrary(prev=>prev.filter(item=>item.id!==asset.id));
    void withLibrary("readwrite",store=>store.delete(asset.id)).catch(()=>{});
  };

  return <div className="wm2-app">
    <header className="wm2-header">
      <div className="wm2-logo">
        {handleBack && (
          <button
            type="button"
            onClick={handleBack}
            className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-[#281b34] px-3 py-1.5 text-xs font-bold uppercase text-white transition-all hover:border-pink-500/60 hover:bg-[#352541] cursor-pointer mr-2.5"
            title="Voltar ao WiseMagic"
          >
            <ChevronLeft size={16} className="text-pink-400" />
            <span className="hidden sm:inline">VOLTAR AO WISEMAGIC</span>
            <span className="sm:hidden">VOLTAR</span>
          </button>
        )}
        <span className="wm2-logo-icon">✦</span>
        <div><b>WISE <em>MAGIC</em></b><small>STUDIO CRIATIVO</small></div>
      </div>
      <div className="wm2-header-title"><span>EDITOR DE ARTES</span><strong>MockupAI Studio • Canecas & Produtos</strong></div>
      <div className="wm2-header-action"><span className="wm2-autosave"><Check size={13}/> Rascunho automático</span><button className="wm2-primary" onClick={()=>exportArt("png")}><Download size={17}/> Salvar arte PNG</button></div>
    </header>

    <nav className="wm2-tabs" aria-label="Áreas do Studio">
      <button className={tab==="arte"?"active":""} onClick={()=>setTab("arte")}><Palette size={18}/> Criar arte</button>
      {/* Nas abas Mockup e Vídeo o preview precisa estar na tela:
          sair do editor ampliado para a caneca aparecer. */}
      <button className={tab==="mockup"?"active":""} onClick={()=>{setTab("mockup");setFullEditor(false);}}><Sparkles size={18}/> Mockup 3D</button>
      <button className={tab==="audio"?"active":""} onClick={()=>setTab("audio")}><Mic2 size={18}/> Narração com IA</button>
      <button className={tab==="video"?"active":""} onClick={()=>{setTab("video");setFullEditor(false);}}><Film size={18}/> Vídeo comercial</button>
    </nav>

    <div className={`wm2-layout ${tab==="arte"?"wm2-art-only":""} ${fullEditor?"wm2-expanded":""}`}>
      <aside className="wm2-sidebar">
        {tab==="mockup"&&<>
          <div className="wm2-sidebar-heading"><small>VISUALIZAÇÃO REALISTA</small><h2>Seu mockup 3D</h2><p>Porcelana brilhosa, copos e garrafas. Arraste o produto para girar.</p></div>
          <label className="wm2-field"><span>ESCOLHER PRODUTO</span><select value={kind} onChange={e=>chooseProduct(e.target.value as ProductKind)}>{Object.entries(PRODUCT_OPTIONS).map(([id,item])=><option key={id} value={id}>{item.label}</option>)}</select></label>
          <div className="wm2-field-group"><label>VISUALIZAR UM OU DOIS PRODUTOS</label><div className="wm2-toggle-row"><button className={!two?"selected":""} onClick={()=>setTwo(false)}>1 produto</button><button className={two?"selected":""} onClick={()=>setTwo(true)}>Frente + verso</button></div><p className="wm2-hint">Com dois produtos você vê os dois lados da mesma arte aplicada.</p></div>
          <div className="wm2-field-group"><label>CORES DO PRODUTO</label><p className="wm2-hint">Escolha a cor da porcelana, da alça, da borda ou do interior.</p><div className="wm2-color-fields">{([['body','Corpo'],['handle','Alça / tampa'],['interior','Interior'],['rim','Borda']] as [keyof MugColors,string][]).map(([part,label])=><label key={part}><span>{label}</span><input type="color" value={colors[part]} onChange={e=>setCeramicColor(part,e.target.value)}/></label>)}</div></div>
          <div className="wm2-field-group"><label>CENÁRIO DA FOTOGRAFIA</label><select value={scene} onChange={e=>choosePhotoPreset(e.target.value as PosterScene)}><option value="claro">Estúdio claro</option><option value="lilas">Lilás delicado</option><option value="escuro">Wise Magic escuro</option></select><button className="wm2-secondary wm2-block wm2-photo-upload" onClick={()=>sceneInputRef.current?.click()}><ImagePlus size={16}/> Enviar meu cenário</button>{sceneBackground&&<><p className="wm2-hint">Usando cenário {sceneOrigin==="ia"?"criado por IA":"enviado por você"}.</p><button className="wm2-scene-remove" onClick={()=>{setSceneBackground("");setSceneOrigin(null);}}>Remover foto do cenário</button></>}</div>
          <details className="wm2-scene-ai"><summary><Sparkles size={16}/> Criar cenário com IA</summary><div className="wm2-scene-ai-fields"><label>ESTILO DO CENÁRIO<select value={sceneStyle} onChange={e=>setSceneStyle(e.target.value as typeof sceneStyle)}><option value="cozinha">Cozinha aconchegante</option><option value="madeira">Mesa de madeira</option><option value="natal">Cenário de Natal</option><option value="atelie">Ateliê criativo</option><option value="luxo">Estúdio de luxo</option></select></label><label>DETALHES (OPCIONAL)<textarea rows={2} maxLength={180} placeholder="Ex.: flores delicadas e luz da manhã" value={sceneDetail} onChange={e=>setSceneDetail(e.target.value)}/></label><button className="wm2-primary wm2-block" disabled={sceneGenerating} onClick={()=>void createPhotoScene()}><Sparkles size={16}/>{sceneGenerating?"Criando cenário...":"Gerar cenário com IA"}</button><p className="wm2-hint">A IA cria somente o fundo. A caneca e sua estampa continuam iguais. Requer ativação segura da API.</p></div></details>
          <div className="wm2-field-group"><label>FORMATO PARA DIVULGAÇÃO</label><div className="wm2-toggle-row"><button className={format==="feed"?"selected":""} onClick={()=>setFormat("feed")}>Feed 1:1</button><button className={format==="story"?"selected":""} onClick={()=>setFormat("story")}>Story 9:16</button></div></div>
          <button className="wm2-primary wm2-block" onClick={exportMockup} disabled={savingPhoto}><FileImage size={16}/> {savingPhoto?"Carregando foto...":"Baixar foto do mockup"}</button>
        </>}

        {tab==="audio"&&<>
          <div className="wm2-sidebar-heading"><small>GERADOR DE ÁUDIO</small><h2>Narração de venda</h2><p>Escreva a fala do seu comercial e escolha a voz.</p></div>
          <label className="wm2-field"><span>TEXTO DA NARRAÇÃO</span><textarea rows={6} maxLength={600} value={narrationText} onChange={e=>{setNarrationText(e.target.value);setAudioBlob(null);}}/><small>{narrationText.length}/600 caracteres</small></label>
          <button className="wm2-secondary wm2-block" onClick={()=>void createNarrationText()} disabled={generatingText}>{generatingText?<><Sparkles size={16}/> Criando texto de venda...</>:<><Sparkles size={16}/> Gerar texto de venda com IA</>}</button>
          <p className="wm2-hint">A IA olha a sua arte e escreve a ideia de venda a partir dela. Depois você pode editar o texto.</p>
          <label className="wm2-field"><span>VOZ</span><select value={voice} disabled={generating} onChange={e=>{setVoice(e.target.value as "Kore"|"Puck");setAudioBlob(null);setAudioUrl("");if("speechSynthesis" in window)speechSynthesis.cancel();}}><option value="Kore">Feminina — Kore</option><option value="Puck">Masculina — Puck</option></select></label>
          <label className="wm2-field"><span>JEITO DE FALAR</span><select value={tone} disabled={generating} onChange={e=>{setTone(e.target.value as typeof tone);setAudioBlob(null);setAudioUrl("");}}><option value="comercial">Comercial animado</option><option value="alegre">Alegre e espontâneo</option><option value="suave">Suave e carinhoso</option></select></label>
          <button className="wm2-primary wm2-block" onClick={()=>void createAudio()} disabled={generating}>{generating?<><Sparkles size={16}/> Gerando narração...</>:<><WandSparkles size={16}/> Gerar áudio com IA</>}</button>
          <button className="wm2-secondary wm2-block" onClick={browserPreview}><Play size={15}/> Ouvir prévia no navegador</button>
          {audioBlob&&<div className="wm2-audio-result"><b><Check size={15}/> Narração pronta!</b><audio controls src={audioUrl}/><button className="wm2-secondary wm2-block" onClick={()=>downloadBlob(audioBlob,"wise-magic-narracao.wav")}><Download size={16}/> Baixar áudio WAV</button></div>}
          <p className="wm2-hint">A geração de voz por IA precisa da chave GEMINI_API_KEY configurada com segurança no projeto. A prévia do navegador funciona sem chave.</p>
        </>}

        {tab==="video"&&<>
          <div className="wm2-sidebar-heading"><small>GERADOR DE VÍDEO 360°</small><h2>Vídeo comercial</h2><p>Grave seu produto girando por 8 segundos, pronto para divulgar.</p></div>
          <div className="wm2-field-group"><label>FORMATO DO VÍDEO</label><div className="wm2-toggle-row"><button className={format==="feed"?"selected":""} onClick={()=>setFormat("feed")}>Feed 1:1</button><button className={format==="story"?"selected":""} onClick={()=>setFormat("story")}>Story 9:16</button></div></div>
          <div className="wm2-field-group"><label>QUANTIDADE NA CENA</label><div className="wm2-toggle-row"><button className={!two?"selected":""} onClick={()=>setTwo(false)}>1 produto</button><button className={two?"selected":""} onClick={()=>setTwo(true)}>2 produtos</button></div></div>
          <label className="wm2-check"><input type="checkbox" checked={soundtrack} onChange={e=>setSoundtrack(e.target.checked)}/> Incluir trilha sonora suave</label>
          <label className="wm2-check"><input type="checkbox" checked={useVoice} onChange={e=>setUseVoice(e.target.checked)} disabled={!audioBlob}/> Incluir narração criada com IA</label>
          {!audioBlob&&<p className="wm2-hint">Para colocar uma narração no vídeo, gere o áudio na aba Narração com IA primeiro.</p>}
          <button className="wm2-primary wm2-block" onClick={()=>void createVideo()} disabled={recording}><Film size={16}/>{recording?`Gravando ${recordProgress}%`:`Gerar vídeo comercial 360°`}</button>
          {recording&&<div className="wm2-progress"><span style={{width:`${recordProgress}%`}}/></div>}
          <p className="wm2-hint">O vídeo é gravado no próprio navegador. O arquivo é MP4 quando disponível; caso contrário, WebM.</p>
        </>}
      </aside>

      <main className="wm2-content">
        <div className="wm2-page-head"><div><span className="wm2-kicker">✦ DA SUA ARTE À DIVULGAÇÃO</span><h1>Crie sua arte. Veja no produto.</h1><p>Monte sua estampa por camadas ou envie a arte pronta. Depois faça o mockup, áudio e vídeo.</p></div><div className="wm2-page-steps"><span className={tab==="arte"?"current":""}>01 Arte</span><span className={tab==="mockup"?"current":""}>02 Mockup</span><span className={tab==="audio"?"current":""}>03 Áudio</span><span className={tab==="video"?"current":""}>04 Vídeo</span></div></div>

        <div className="wm2-settings-bar"><label><span>PRODUTO</span><select value={kind} onChange={e=>chooseProduct(e.target.value as ProductKind)}>{Object.entries(PRODUCT_OPTIONS).map(([id,item])=><option value={id} key={id}>{item.label}</option>)}</select></label><div className="wm2-settings-divider"/><label><span>LARGURA DA ARTE</span><div className="wm2-dimension"><input type="number" value={spec.widthCm} min="1" max="35" step=".5" onChange={e=>setSpec(p=>({...p,widthCm:Number(e.target.value)}))}/> cm</div></label><label><span>ALTURA DA ARTE</span><div className="wm2-dimension"><input type="number" value={spec.heightCm} min="1" max="22" step=".5" onChange={e=>setSpec(p=>({...p,heightCm:Number(e.target.value)}))}/> cm</div></label><span className="wm2-quality"><Check size={14}/> 300 DPI para impressão</span></div>
        <p className="wm2-measure-note">As medidas iniciais são sugestões. Use a largura e a altura imprimíveis do seu fornecedor para o arquivo final.</p>
        {!!issues.length&&<div className="wm2-spec-warning"><CircleHelp size={16}/>{issues[0]?.message}</div>}

        <div className="wm2-panels">
          <section className="wm2-card wm2-editor-card" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();uploadKind.current="arte";void addFiles(e.dataTransfer.files);}}>
            <div className="wm2-card-title"><div><h2><Palette size={18}/> Editor de arte</h2><p>Arraste, aumente, gire e personalize suas imagens.</p></div><div className="wm2-icon-row"><IconButton label="Desfazer" onClick={()=>artRef.current?.undo()} disabled={!history.undo}><Undo2 size={17}/></IconButton><IconButton label="Refazer" onClick={()=>artRef.current?.redo()} disabled={!history.redo}><Redo2 size={17}/></IconButton><IconButton label={fullEditor?"Voltar ao tamanho normal":"Ampliar editor"} onClick={()=>setFullEditor(v=>!v)}>{fullEditor?<ChevronLeft size={17}/>:<Expand size={17}/>}</IconButton></div></div>
            <div className="wm2-editor-tools">
              <button
                type="button"
                onClick={() => setIsDriveModalOpen(true)}
                style={{
                  background: "linear-gradient(135deg, #9333ea 0%, #ec4899 100%)",
                  color: "#ffffff",
                  fontWeight: 700,
                  boxShadow: "0 2px 12px rgba(236, 72, 153, 0.4)",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                }}
              >
                <FolderArchive size={16} /> Pegar do Drive de Arquivos
              </button>
              <button onClick={()=>openPicker("arte")}><UploadCloud size={16}/> Arte pronta / papel de fundo</button>
              <button onClick={()=>openPicker("elemento")}><ImagePlus size={16}/> Adicionar imagem</button>
              <button onClick={()=>void artRef.current?.autoDuplicate()} title="Duplicar estampa automaticamente lado a lado"><Sparkles size={16}/> Duplicar estampa automática</button>
              <button aria-expanded={textToolsOpen} onClick={()=>setTextToolsOpen(open=>!open)}><Type size={16}/> Texto</button>
              <label className="wm2-editor-color"><Palette size={16}/><span>Cor de fundo</span><input aria-label="Escolher cor de fundo da arte" type="color" value={bgColor} onChange={e=>{setBgColor(e.target.value);artRef.current?.setBackground(e.target.value);}}/></label>
              <button className="wm2-mobile-hide" onClick={()=>artRef.current?.addShape("circle")}><Plus size={16}/> Forma</button>
              {selection?.type.toLowerCase()==="image"&&<div className="wm2-image-tools"><button onClick={()=>artRef.current?.scaleSelected(.85)}>− Diminuir</button><button onClick={()=>artRef.current?.scaleSelected(1.15)}>+ Aumentar</button><button onClick={()=>artRef.current?.flipSelected(true)}>Espelhar</button><button onClick={()=>void artRef.current?.duplicateSelected()}>Duplicar</button><button onClick={()=>artRef.current?.fitSelectedToArt()}>Encaixar</button></div>}
            </div>
            {textToolsOpen&&<div className="wm2-text-panel"><label htmlFor="wm2-new-text">Escreva o texto que deseja colocar na arte</label><textarea id="wm2-new-text" rows={2} value={text} onChange={e=>setText(e.target.value)}/><button className="wm2-primary" onClick={addWords}><Type size={15}/> Colocar texto na arte</button></div>}
            {!!library.length&&<details className="wm2-uploaded-elements"><summary>Reutilizar elementos enviados ({library.length})</summary><div className="wm2-assets">{library.map(asset=><div className="wm2-asset" key={asset.id}><button title={`Adicionar ${asset.name}`} onClick={()=>void artRef.current?.addImage(asset.src)}><img src={asset.src} alt={asset.name}/></button><button className="wm2-remove-asset" aria-label={`Excluir ${asset.name} da lista`} onClick={()=>removeAsset(asset)}><X size={13}/></button></div>)}</div></details>}
            <div className="wm2-art-stage"><ArtEditor ref={artRef} widthCm={Math.max(1,spec.widthCm)} heightCm={Math.max(1,spec.heightCm)} onTexture={setTexture} onSelection={setSelection} onHistory={(undo,redo)=>setHistory({undo,redo})}/></div>
            <div className="wm2-art-footer"><span><Layers size={15}/> Área de criação: <b>{dims}</b></span><span>Arraste para mover • puxe os cantos para ajustar</span></div>
            {selection&&<div className="wm2-selection-bar"><span>{selection.text!==undefined?"TEXTO SELECIONADO":"IMAGEM SELECIONADA"}</span>{selection.text!==undefined&&<><label>Escrever <input className="wm2-edit-text" aria-label="Editar texto selecionado" type="text" value={selection.text} onChange={e=>artRef.current?.setSelectedText(e.target.value)}/></label><label>Cor <input aria-label="Cor do texto selecionado" type="color" value={/^#[0-9a-f]{6}$/i.test(selection.fill)?selection.fill:textColor} onChange={e=>{setTextColor(e.target.value);artRef.current?.setSelectedColor(e.target.value);}}/></label><label>Fonte <select value={selection.fontFamily??"Georgia"} onChange={e=>artRef.current?.setSelectedFontFamily(e.target.value)}>{FONTS.map(f=><option value={f} key={f}>{f}</option>)}</select></label><label>Tamanho <input type="number" min="12" max="240" value={selection.fontSize??56} onChange={e=>artRef.current?.setSelectedFontSize(Number(e.target.value))}/></label></>}<IconButton label="Excluir elemento selecionado" onClick={()=>artRef.current?.removeSelected()}><Trash2 size={16}/></IconButton></div>}
            <div className="wm2-export-row"><label>PAPEL <select value={paper} onChange={e=>setPaper(e.target.value as typeof paper)}><option value="A4">A4</option><option value="A3">A3</option><option value="arte">Arte exata</option></select></label><label className="wm2-mirror"><input type="checkbox" checked={mirror} onChange={e=>setMirror(e.target.checked)}/> Espelhar para sublimação</label><div className="wm2-export-buttons"><button onClick={()=>exportArt("pdf")}><FileText size={16}/> PDF</button><button className="wm2-primary" onClick={()=>exportArt("png")}><Download size={16}/> PNG 300 DPI</button></div></div>
            <div className="wm2-a4-sheet">
              <div className="wm2-a4-heading"><div><h3>Monte uma folha A4 com suas artes</h3><p>Crie as estampas uma de cada vez. Guarde cada arte, comece a próxima e imprima todas juntas, no tamanho certo.</p></div><label>ARTES POR FOLHA <select value={sheetCount} onChange={e=>{const count=Number(e.target.value) as 1|3|4;setSheetCount(count);setSelectedSheetIds(sheetArts.slice(0,count).map(item=>item.id));}}><option value={1}>1 arte</option><option value={3}>3 artes</option><option value={4}>4 artes</option></select></label></div>
              <div className="wm2-sheet-actions"><button className="wm2-secondary" onClick={saveToA4Sheet}><Plus size={15}/>{editingSheetId?"Atualizar na folha":"Guardar arte atual"}</button><button className="wm2-secondary" onClick={startNewArtwork}><Palette size={15}/> Criar próxima arte</button></div>
              {!!sheetArts.length&&<div className="wm2-sheet-gallery">{sheetArts.map(item=><div className="wm2-sheet-item" key={item.id}><img src={item.dataUrl} alt={`Prévia de ${item.label}`}/><div><label className="wm2-sheet-choice"><input type="checkbox" checked={selectedSheetIds.includes(item.id)} onChange={e=>selectSheetArtwork(item.id,e.target.checked)}/><b>{item.label}</b></label><small>{item.widthCm} × {item.heightCm} cm</small><div><button onClick={()=>editSheetArtwork(item)}>Editar</button><button onClick={()=>removeSheetArtwork(item)}>Remover</button></div></div></div>)}</div>}
              <div className="wm2-sheet-footer"><p>{sheetCount===1?"Baixe a arte que está no editor.":`${selectedSheetIds.length} de ${sheetCount} artes escolhidas para a folha.`} {maxA4===3?"No tamanho atual, cabem até 3 artes na A4.":maxA4===4?"O tamanho atual permite até 4 artes na A4.":`No tamanho atual, cabem até ${maxA4} arte${maxA4===1?"":"s"} na A4.`} As imagens não serão diminuídas automaticamente.</p><button className="wm2-primary" onClick={exportSheetA4}><FileText size={16}/> Baixar folha A4 em PDF</button></div>
            </div>
          </section>

          {!fullEditor&&<section className="wm2-card wm2-preview-card"><div className="wm2-card-title"><div><h2><Sparkles size={18}/> Mockup realista <span className="wm2-live">AO VIVO</span></h2><p>Porcelana brilhante, garrafa e squeeze com sua arte aplicada.</p></div><IconButton label="Reiniciar posição" onClick={()=>previewRef.current?.reset()}><RotateCcw size={18}/></IconButton></div>
            <div className={`wm2-preview-stage wm2-scene-${scene}`} style={sceneBackground?{backgroundImage:`url("${sceneBackground}")`,backgroundSize:"cover",backgroundPosition:"center"}:undefined}><GlossyProductPreview ref={previewRef} artUrl={texture} kind={kind} colors={colors} printWidthCm={spec.widthCm} diameterCm={product.body.diameterCm} two={two} spinning={spinning} scene={scene} backgroundUrl={sceneBackground}/><span className="wm2-drag-label">⤾ Arraste para girar</span></div>
            <div className="wm2-preview-switches"><div className="wm2-toggle-row"><button className={!two?"selected":""} onClick={()=>setTwo(false)}>1 produto</button><button className={two?"selected":""} onClick={()=>setTwo(true)}>Frente + verso</button></div><button className="wm2-spin" onClick={()=>setSpinning(v=>!v)}>{spinning?<Pause size={14}/>:<Play size={14}/>} Giro {spinning?"ativo":"parado"}</button></div>
            <div className="wm2-preview-download"><div><b>Gostou do seu mockup?</b><p>Baixe uma foto bonita para divulgar.</p></div><button className="wm2-primary" onClick={exportMockup} disabled={savingPhoto}><Download size={15}/> {savingPhoto?"Carregando foto...":"Baixar foto"}</button></div>
          </section>}
        </div>
        <p className="wm2-footer">As medidas são sugestões. Confira o tamanho imprimível do produto real antes de sublimar.</p>
      </main>
    </div>
    <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e:ChangeEvent<HTMLInputElement>)=>{void addFiles(e.target.files??[]);e.target.value="";}}/>
    <input ref={sceneInputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e:ChangeEvent<HTMLInputElement>)=>{void uploadPhotoBackground(e.target.files);e.target.value="";}}/>
    {notice&&<div className="wm2-toast" role="status"><Check size={17}/>{notice}<button onClick={()=>setNotice("")} aria-label="Fechar aviso"><X size={14}/></button></div>}
    <DriveAssetPickerModal
      isOpen={isDriveModalOpen}
      onClose={() => setIsDriveModalOpen(false)}
      onSelectAsset={handleSelectDriveAsset}
    />
  </div>;
}
