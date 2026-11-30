import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  ArrowDownToLine, ArrowLeftRight, BringToFront, Check, ChevronDown, CircleHelp, Copy,
  Download, Eye, FileImage, FileText, FlipVertical, Flower2, ImagePlus, Layers3,
  LayoutTemplate, Maximize2, Minus, MousePointer2, Palette, Pause, Play, Plus,
  Redo2, RotateCcw, Save, SendToBack, Shapes, Sparkles, Trash2, Type, Undo2,
  UploadCloud, WandSparkles, X,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { ArtEditor, type ArtEditorHandle, type ArtSelection } from "./ArtEditor";
import { MugPreview, type MugPreviewHandle } from "./MugPreview";
import { COLOR_PRESETS, MUG_MODELS, validateSpec, type MugColors, type MugModelId } from "@/lib/mug/models";
import { fitOnPaper, setJpegDpi, setPngDpi } from "@/lib/export/units";
import { useStudio, type PanelId } from "./canecas-store";
import "./studio.css";

type MenuItem = {id:PanelId;label:string;icon:typeof LayoutTemplate};
const menu:MenuItem[]=[
  {id:"modelos",label:"Modelos",icon:LayoutTemplate},{id:"arquivos",label:"Enviar",icon:UploadCloud},
  {id:"biblioteca",label:"Biblioteca",icon:Flower2},{id:"papeis",label:"Papéis",icon:FileImage},
  {id:"textos",label:"Textos",icon:Type},{id:"elementos",label:"Elementos",icon:Shapes},
  {id:"fundos",label:"Fundos",icon:Palette},{id:"camadas",label:"Editar",icon:Layers3},
  {id:"cores",label:"Caneca",icon:Sparkles},{id:"projetos",label:"Projetos",icon:Save},
];

const starterImages = [
  {label:"Floral delicado",kind:"floral" as const,icon:"🌸",background:"#f9e3ee"},
  {label:"Natal afetivo",kind:"natal" as const,icon:"🎄",background:"#e5f1e9"},
  {label:"Professora",kind:"professora" as const,icon:"📚",background:"#e9e0f6"},
  {label:"Em branco",kind:"branco" as const,icon:"＋",background:"#fffafd"},
];
const backgrounds=["#fffafd","#ffffff","#f9e3ee","#efd9f8","#e9f0e6","#fff1d6","#d9eef5","#1c1427","#fab5cd","#a792d3"];
const sessionGallery=[
  {label:"Flor",icon:"🌸"},{label:"Folhas",icon:"🌿"},{label:"Borboleta",icon:"🦋"},
  {label:"Coração",icon:"💗"},{label:"Estrela",icon:"✨"},{label:"Presente",icon:"🎁"},
  {label:"Natal",icon:"🎄"},{label:"Café",icon:"☕"},{label:"Laço",icon:"🎀"},
  {label:"Livros",icon:"📚"},{label:"Abelha",icon:"🐝"},{label:"Bolo",icon:"🎂"},
];
const colorLabels:{key:keyof MugColors;label:string}[]=[
  {key:"body",label:"Corpo"},{key:"handle",label:"Alça"},{key:"interior",label:"Interior"},{key:"rim",label:"Borda"},
];
type SavedProject={id:string;name:string;date:string;modelId:MugModelId;json:string};
const PROJECT_KEY="wise-magic-caneca-projects-v1";

function IconButton({children,onClick,disabled,title,className=""}:{children:ReactNode;onClick:()=>void;disabled?:boolean;title:string;className?:string}){
  return <button type="button" className={`wm-icon-btn ${className}`} onClick={onClick} disabled={disabled} title={title} aria-label={title}>{children}</button>;
}
function ToolCard({children,onClick}:{children:ReactNode;onClick:()=>void}){
  return <button className="wm-tool-card" type="button" onClick={onClick}>{children}</button>;
}
function download(url:string,name:string){if(!url)return;const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();}
function downloadPrintImage(url:string,format:"png"|"jpeg"){
  if(!url)return;
  const bytes=Uint8Array.from(atob(url.slice(url.indexOf(",")+1)),char=>char.charCodeAt(0));
  const withDpi=format==="png"?setPngDpi(bytes,300):setJpegDpi(bytes,300);
  const blob=new Blob([new Uint8Array(withDpi)],{type:format==="png"?"image/png":"image/jpeg"});
  const objectUrl=URL.createObjectURL(blob);
  download(objectUrl,`wise-magic-arte-caneca-300dpi.${format==="jpeg"?"jpg":"png"}`);
  window.setTimeout(()=>URL.revokeObjectURL(objectUrl),30_000);
}

export function StudioWorkspace(){
  const editor=useRef<ArtEditorHandle>(null);
  const preview=useRef<MugPreviewHandle>(null);
  const upload=useRef<HTMLInputElement>(null);
  const [uploadAsBackground,setUploadAsBackground]=useState(false);
  const [texture,setTexture]=useState("");
  const [selection,setSelection]=useState<ArtSelection|null>(null);
  const [history,setHistory]=useState({undo:false,redo:false});
  const [files,setFiles]=useState<{name:string;src:string}[]>([]);
  const [text,setText]=useState("Um presente com carinho ♡");
  const [spinning,setSpinning]=useState(true);
  const [zoom,setZoom]=useState(6.3);
  const [mirror,setMirror]=useState(true);
  const [paper,setPaper]=useState<"A4"|"A3"|"arte">("A4");
  const [showPrint,setShowPrint]=useState(false);
  const [savedProjects,setSavedProjects]=useState<SavedProject[]>([]);
  const [message,setMessage]=useState("");
  const {modelId,body,spec,colors,activePanel,projectName,setModel,setColors,setSpec,set:storeSet}=useStudio();
  const errors=validateSpec(spec,body);
  const dimensions=`${spec.widthCm.toLocaleString("pt-BR")} × ${spec.heightCm.toLocaleString("pt-BR")} cm`;

  useEffect(()=>{try{setSavedProjects(JSON.parse(window.localStorage.getItem(PROJECT_KEY)||"[]"))}catch{}},[]);
  useEffect(()=>{if(!message)return;const timer=setTimeout(()=>setMessage(""),3800);return()=>clearTimeout(timer)},[message]);
  useEffect(()=>{
    const onKey=(event:KeyboardEvent)=>{
      const t=event.target as HTMLElement;
      if(t.closest("input,textarea,select")||t.isContentEditable)return;
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="z"){event.preventDefault();editor.current?.undo();}
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="y"){event.preventDefault();editor.current?.redo();}
      if(event.key==="Delete"||event.key==="Backspace")editor.current?.removeSelected();
    };
    window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);
  },[]);

  const pickFile=(background=false)=>{setUploadAsBackground(background);upload.current?.click();};
  const onFile=async(e:ChangeEvent<HTMLInputElement>)=>{
    const list=Array.from(e.target.files||[]);
    for(const file of list){
      if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setMessage("Envie uma imagem PNG, JPG ou WebP.");continue;}
      if(file.size>15*1024*1024){setMessage("A imagem deve ter até 15 MB.");continue;}
      const src=await new Promise<string>(resolve=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.readAsDataURL(file);});
      setFiles(prev=>[{name:file.name,src},...prev]);
      try{await editor.current?.addImage(src,uploadAsBackground);setMessage("Imagem adicionada! Confira o resultado na caneca.");}
      catch{setMessage("Não foi possível abrir a imagem.");}
    }
    e.target.value="";
  };

  const downloadArt=(kind:"png"|"jpeg"|"pdf")=>{
    if(errors.length){setMessage(errors[0]?.message ?? "Confira as medidas da arte.");return;}
    try{
      if(kind==="pdf"){
        const art=editor.current?.exportDataUrl(300,"png",mirror);if(!art)return;
        const fit=fitOnPaper(spec.widthCm,spec.heightCm,paper,0,.5);
        if(!fit.fits){setMessage("Esta arte não cabe no papel selecionado. Escolha A3 ou tamanho da arte.");return;}
        const width=fit.pageWidthCm*10,height=fit.pageHeightCm*10;
        const pdf=new jsPDF({orientation:fit.landscape?"landscape":"portrait",unit:"mm",format:[width,height],compress:true});
        pdf.addImage(art,"PNG",(width-spec.widthCm*10)/2,(height-spec.heightCm*10)/2,spec.widthCm*10,spec.heightCm*10);
        pdf.save("wise-magic-arte-caneca.pdf");
      }else{
        const art=editor.current?.exportDataUrl(300,kind,mirror)||"";
        downloadPrintImage(art,kind);
      }
      setMessage("Arquivo preparado nas medidas selecionadas!");
    }catch{setMessage("Erro ao exportar. Tente novamente ou reduza o tamanho das imagens.");}
  };
  const downloadMockup=()=>{const data=preview.current?.capture();if(data){download(data,"wise-magic-mockup-caneca.png");setMessage("Mockup salvo em PNG!");}};
  const saveProject=()=>{
    const json=editor.current?.serialize();if(!json)return;
    const list:SavedProject[]=[{id:crypto.randomUUID(),name:projectName||"Minha caneca",date:new Date().toLocaleDateString("pt-BR"),modelId,json},...savedProjects];
    try{window.localStorage.setItem(PROJECT_KEY,JSON.stringify(list));setSavedProjects(list);setMessage("Projeto salvo neste navegador!");}
    catch{setMessage("O navegador ficou sem espaço. Tente usar imagens menores.");}
  };
  const chooseModel=(id:MugModelId)=>{setModel(id);setMessage("Modelo alterado. Confira as medidas antes de imprimir.");};

  const sideContent=()=>{
    switch(activePanel){
      case "modelos":return <><p className="wm-panel-hint">Escolha um modelo para começar. Depois personalize cada detalhe.</p><div className="wm-panel-caption">MODELOS DE ARTE</div><div className="wm-template-grid">{starterImages.map(t=><ToolCard key={t.kind} onClick={()=>editor.current?.applyTemplate(t.kind)}><div className="wm-template-art" style={{background:t.background}}><span>{t.icon}</span><b>{t.kind==="branco"?"Criar do zero":t.label}</b></div><small>{t.label}</small></ToolCard>)}</div><div className="wm-panel-caption">ESCOLHA SUA CANECA</div><div className="wm-model-list">{MUG_MODELS.map(m=><button key={m.id} className={modelId===m.id?"selected":""} onClick={()=>chooseModel(m.id)}><span>☕</span><div><b>{m.name}</b><small>{m.description}</small></div>{modelId===m.id&&<Check size={15}/>}</button>)}</div></>;
      case "arquivos":return <><p className="wm-panel-hint">Envie sua arte pronta ou imagens para montar uma estampa. A caneca atualiza automaticamente.</p><button className="wm-upload-zone" onClick={()=>pickFile(true)}><UploadCloud size={30}/><b>Enviar arte pronta</b><small>Ajusta a imagem à área completa da caneca</small><small>PNG, JPG ou WebP • até 15 MB</small></button><button className="wm-secondary wm-full" onClick={()=>pickFile()}>Adicionar imagem como elemento</button><div className="wm-panel-caption">ARQUIVOS ENVIADOS</div><div className="wm-upload-grid">{files.map((f,i)=><button key={i} onClick={()=>void editor.current?.addImage(f.src)} title={f.name}><img src={f.src} alt={f.name}/></button>)}</div>{!files.length&&<p className="wm-empty">Seus arquivos aparecerão aqui.</p>}</>;
      case "biblioteca":return <><p className="wm-panel-hint">Elementos ilustrativos para criar sua primeira arte. Uma biblioteca premium poderá ser conectada depois.</p><div className="wm-panel-caption">ELEMENTOS CRIATIVOS</div><div className="wm-emoji-grid">{sessionGallery.map(item=><button key={item.label} onClick={()=>editor.current?.addText(item.icon)} title={item.label}>{item.icon}</button>)}</div></>;
      case "papeis":return <><p className="wm-panel-hint">Comece com uma cor de base ou envie um papel digital da sua coleção.</p><div className="wm-panel-caption">FUNDOS COMBINANDO</div><div className="wm-swatch-grid">{backgrounds.map(c=><button key={c} style={{background:c}} onClick={()=>editor.current?.setBackground(c)} title={c}/>)}</div><button className="wm-secondary wm-full" onClick={()=>pickFile(true)}><ImagePlus size={15}/> Enviar papel digital</button></>;
      case "textos":return <><p className="wm-panel-hint">Adicione nomes, frases e dedicatórias. Clique duas vezes no texto para editar.</p><label className="wm-field-label">SEU TEXTO<textarea value={text} onChange={e=>setText(e.target.value)} rows={3}/></label><button className="wm-primary wm-full" onClick={()=>editor.current?.addText(text)}><Plus size={16}/> Adicionar texto</button><div className="wm-panel-caption">FRASES RÁPIDAS</div>{["Feito com amor ♡","Você é especial!","Um café, mil ideias ✨","Para alguém incrível 💜"].map(t=><button key={t} className="wm-text-preset" onClick={()=>editor.current?.addText(t)}>{t}</button>)}</>;
      case "elementos":return <><p className="wm-panel-hint">Adicione elementos decorativos ou formas. Selecione para mover, girar ou redimensionar.</p><div className="wm-panel-caption">ELEMENTOS</div><div className="wm-emoji-grid">{sessionGallery.map(item=><button key={item.label} onClick={()=>editor.current?.addText(item.icon)}>{item.icon}</button>)}</div><div className="wm-panel-caption">FORMAS</div><div className="wm-shape-row"><button onClick={()=>editor.current?.addShape("circle")}>●</button><button onClick={()=>editor.current?.addShape("rect")}>▣</button><button onClick={()=>editor.current?.addShape("star")}>★</button></div></>;
      case "fundos":return <><p className="wm-panel-hint">Escolha uma cor para a estampa. A cor do papel não muda a cerâmica.</p><div className="wm-panel-caption">CORES DE FUNDO</div><div className="wm-swatch-grid">{backgrounds.map(c=><button key={c} style={{background:c}} onClick={()=>editor.current?.setBackground(c)}/>)}</div><label className="wm-field-label">OUTRA COR<input type="color" defaultValue="#fffafd" onChange={e=>editor.current?.setBackground(e.target.value)}/></label><button className="wm-secondary wm-full" onClick={()=>pickFile(true)}>Enviar imagem de fundo</button></>;
      case "camadas":return <><p className="wm-panel-hint">Clique em um objeto na arte para editar. Arraste os pontos para mudar o tamanho e use a alça para girar.</p><div className="wm-panel-caption">OBJETO SELECIONADO</div>{selection?<div className="wm-selection-tools"><label>Cor<input type="color" value={/^#[0-9a-f]{6}$/i.test(selection.fill)?selection.fill:"#b589f7"} onChange={e=>editor.current?.setSelectedColor(e.target.value)}/></label><label>Opacidade <input type="range" min="0.1" max="1" step="0.05" value={selection.opacity} onChange={e=>editor.current?.setSelectedOpacity(Number(e.target.value))}/></label>{selection.text!==undefined&&<label>Texto<textarea value={selection.text} onChange={e=>editor.current?.setSelectedText(e.target.value)} rows={3}/></label>}<div className="wm-edit-grid"><button onClick={()=>void editor.current?.duplicateSelected()}><Copy size={16}/>Duplicar</button><button onClick={()=>editor.current?.flipSelected(true)}><ArrowLeftRight size={16}/>Espelhar</button><button onClick={()=>editor.current?.flipSelected(false)}><FlipVertical size={16}/>Virar</button><button onClick={()=>editor.current?.reorder(true)}><BringToFront size={16}/>À frente</button><button onClick={()=>editor.current?.reorder(false)}><SendToBack size={16}/>Atrás</button><button className="danger" onClick={()=>editor.current?.removeSelected()}><Trash2 size={16}/>Excluir</button></div></div>:<p className="wm-empty">Selecione um elemento no editor.</p>}</>;
      case "cores":return <><p className="wm-panel-hint">Combine a caneca com sua arte. Você pode mudar cada parte separadamente.</p>{colorLabels.map(item=><div key={item.key} className="wm-color-group"><div className="wm-color-name"><b>{item.label}</b><label style={{background:colors[item.key]}}><input type="color" value={colors[item.key]} onChange={e=>setColors({[item.key]:e.target.value})}/></label></div><div className="wm-color-presets">{COLOR_PRESETS.map(c=><button key={c.value} style={{background:c.value}} onClick={()=>setColors({[item.key]:c.value})} title={c.name}/>)}</div></div>)}<p className="wm-muted-note">A cor da caneca é ilustrativa. Confira se o modelo físico permite sublimação.</p></>;
      case "projetos":return <><p className="wm-panel-hint">Salve sua criação neste navegador e continue depois.</p><button className="wm-primary wm-full" onClick={saveProject}><Save size={15}/> Salvar projeto</button><div className="wm-panel-caption">MEUS PROJETOS SALVOS</div>{savedProjects.length? savedProjects.map(p=><div className="wm-saved-project" key={p.id}><div><b>{p.name}</b><small>{p.date}</small></div><button onClick={()=>{setModel(p.modelId);void editor.current?.restore(p.json);setMessage("Projeto recuperado.");}}>Abrir</button></div>):<p className="wm-empty">Nenhum projeto salvo ainda.</p>}</>;
      case "ia":return <><p className="wm-panel-hint">A ferramenta de fotos e narrações com IA será integrada na próxima etapa.</p><div className="wm-coming-soon"><WandSparkles size={30}/><b>Impulso de Vendas</b><p>Prepare fotos, legendas e narrações para vender suas canecas.</p><span>Em preparação</span></div></>;
    }
  };

  return <div className="wm-studio">
    <header className="wm-header"><div className="wm-brand"><span className="wm-brand-symbol">✦</span><div><strong>WISE <em>MAGIC</em></strong><small>STUDIO DE CANECAS</small></div></div><span className="wm-header-subtitle">Crie, visualize e venda.</span><div className="wm-header-actions"><span className="wm-saved-hint"><span/> Rascunho automático</span><button className="wm-secondary" onClick={saveProject}><Save size={15}/> Salvar</button><button className="wm-primary" onClick={()=>setShowPrint(true)}><Download size={16}/> Exportar arte</button></div></header>
    <div className="wm-app-body">
      <nav className="wm-toolrail" aria-label="Ferramentas do Studio"><span className="wm-rail-caption">CRIAR</span>{menu.map(item=><button key={item.id} title={item.label} className={activePanel===item.id?"active":""} onClick={()=>storeSet({activePanel:item.id})}><item.icon size={22} strokeWidth={1.9}/><small>{item.label}</small></button>)}<span className="wm-rail-caption">VENDER</span><button className={activePanel==="ia"?"active":""} onClick={()=>storeSet({activePanel:"ia"})}><WandSparkles size={22}/><small>Divulgar</small></button></nav>
      <aside className="wm-sidebar"><div className="wm-sidebar-title"><span>FERRAMENTAS CRIATIVAS</span><h2>{({modelos:"Vamos começar?",arquivos:"Suas imagens",biblioteca:"Biblioteca criativa",papeis:"Papéis digitais",textos:"Textos e frases",elementos:"Detalhes especiais",fundos:"Cores e fundos",camadas:"Editar elemento",cores:"Personalizar caneca",projetos:"Meus projetos",ia:"Criação com IA"} as Record<PanelId,string>)[activePanel]}</h2></div><div className="wm-sidebar-content">{sideContent()}</div><div className="wm-sidebar-tip"><Sparkles size={18}/><div><b>Uma ideia, mil possibilidades.</b><p>Personalize tudo do seu jeitinho!</p></div></div></aside>
      <main className="wm-workspace"><div className="wm-intro"><div><div className="wm-eyebrow">✦ SEU ESPAÇO DE CRIAÇÃO</div><h1>Vamos criar uma caneca linda<span>.</span></h1><p>Crie sua estampa e veja a mágica acontecer em tempo real.</p></div><div className="wm-steps"><span className="selected">1 <b>Crie sua arte</b></span><span>›</span><span>2 <b>Veja em 3D</b></span><span>›</span><span>3 <b>Baixe e venda</b></span></div></div>
        <section className="wm-settings"><label>MODELO DA CANECA<select value={modelId} onChange={e=>chooseModel(e.target.value as MugModelId)}>{MUG_MODELS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><div className="wm-setting-divider"/><label>ÁREA DA ARTE <div className="wm-size-fields"><input type="number" aria-label="Largura da arte em cm" min="1" max="35" step=".5" value={spec.widthCm} onChange={e=>setSpec({widthCm:Number(e.target.value)})}/><span>×</span><input type="number" aria-label="Altura da arte em cm" min="1" max="20" step=".5" value={spec.heightCm} onChange={e=>setSpec({heightCm:Number(e.target.value)})}/><small>cm</small></div></label><div className="wm-setting-divider"/><label>COR DO CORPO <div className="wm-quick-colors">{COLOR_PRESETS.slice(0,8).map(c=><button key={c.value} title={c.name} className={colors.body===c.value?"selected":""} style={{background:c.value}} onClick={()=>setColors({body:c.value})}/>)}</div></label><div className="wm-print-badge"><Check size={15}/><span>Pronto para impressão<br/><b>300 DPI</b></span></div></section>
        {errors.length>0&&<div className="wm-spec-alert"><CircleHelp size={16}/>{errors[0]?.message}</div>}
        <div className="wm-work-grid"><section className="wm-surface wm-editor"><div className="wm-card-head"><div><h2>Minha arte <span className="wm-live-dot"/></h2><p>Crie e personalize a estampa da sua caneca</p></div><div className="wm-card-tools"><IconButton title="Desfazer" onClick={()=>editor.current?.undo()} disabled={!history.undo}><Undo2 size={16}/></IconButton><IconButton title="Refazer" onClick={()=>editor.current?.redo()} disabled={!history.redo}><Redo2 size={16}/></IconButton><span className="wm-tool-divider"/><IconButton title="Duplicar" onClick={()=>void editor.current?.duplicateSelected()}><Copy size={16}/></IconButton><IconButton title="Excluir" onClick={()=>editor.current?.removeSelected()}><Trash2 size={16}/></IconButton></div></div>
          <div className="wm-art-area"><div className="wm-art-fit"><ArtEditor ref={editor} widthCm={Math.max(1,spec.widthCm)} heightCm={Math.max(1,spec.heightCm)} onTexture={setTexture} onSelection={setSelection} onHistory={(undo,redo)=>setHistory({undo,redo})}/></div><div className="wm-ruler"><span>0 cm</span><span>Área de criação</span><span>{spec.widthCm} cm</span></div></div><div className="wm-editor-note"><span><MousePointer2 size={14}/> Arraste os objetos para mover • clique duas vezes para editar o texto</span><b>{dimensions}</b></div></section>
          <section className="wm-surface wm-preview"><div className="wm-card-head"><div><h2>Sua caneca em 3D <span className="wm-live-badge">● AO VIVO</span></h2><p>O mockup acompanha suas alterações</p></div><IconButton title="Restaurar posição" onClick={()=>preview.current?.reset()}><RotateCcw size={18}/></IconButton></div><div className="wm-preview-stage"><MugPreview ref={preview} artUrl={texture} body={body} spec={spec} colors={colors} spinning={spinning} zoom={zoom}/><span className="wm-drag-hint">⤾ Arraste para girar</span></div><div className="wm-preview-controls"><button className={`wm-spin-btn ${spinning?"active":""}`} onClick={()=>setSpinning(!spinning)}>{spinning?<Pause size={13}/>:<Play size={13}/>} Giro automático <span className="wm-switch"/></button><div className="wm-zoom"><Minus size={13}/><input type="range" min="4.3" max="9.3" step=".1" value={zoom} onChange={e=>setZoom(Number(e.target.value))} aria-label="Zoom da caneca"/><Plus size={13}/></div></div><div className="wm-preview-bottom"><div><b>Gostou do resultado?</b><small>Salve o mockup para mostrar às suas clientes.</small></div><button className="wm-secondary" onClick={downloadMockup}><Download size={14}/> Baixar mockup</button></div></section></div>
        <div className="wm-bottom-grid"><div className="wm-export-banner"><div className="wm-banner-icon"><ArrowDownToLine size={24}/></div><div><h3>Prontinha para imprimir?</h3><p>Baixe a arte nas medidas escolhidas, em alta qualidade.</p></div><button onClick={()=>downloadArt("png")}>PNG 300 DPI</button><button onClick={()=>setShowPrint(true)}>PDF para imprimir</button></div><div className="wm-ai-banner"><div className="wm-banner-icon"><WandSparkles size={24}/></div><div><h3>Da criação à divulgação!</h3><p>Fotos e narrações com IA serão a próxima etapa.</p></div><button onClick={()=>storeSet({activePanel:"ia"})}>Conhecer <ChevronDown size={14}/></button></div></div>
        <p className="wm-footer-note">Confira sempre a área sublimável e as medidas indicadas pelo fornecedor da sua caneca.</p>
      </main>
    </div>
    <input ref={upload} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={e=>void onFile(e)}/>
    {message&&<div className="wm-toast" role="status">{message}</div>}
    {showPrint&&<div className="wm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Exportar arte"><div className="wm-export-modal"><div className="wm-modal-heading"><div><span className="wm-eyebrow">ARQUIVO PARA SUBLIMAÇÃO</span><h2>Exportar minha arte</h2></div><IconButton title="Fechar" onClick={()=>setShowPrint(false)}><X size={20}/></IconButton></div><p>Escolha como deseja preparar a estampa. O PDF contém a arte plana em tamanho real, sem a fotografia da caneca.</p><label>TIPO DE PAPEL<select value={paper} onChange={e=>setPaper(e.target.value as typeof paper)}><option value="A4">A4 (21 × 29,7 cm)</option><option value="A3">A3 (29,7 × 42 cm)</option><option value="arte">No tamanho exato da arte</option></select></label><label className="wm-checkbox"><input type="checkbox" checked={mirror} onChange={e=>setMirror(e.target.checked)}/> Espelhar a arte para transferência por sublimação</label><div className="wm-export-info"><Eye size={17}/><span>Arte: <b>{dimensions}</b> • Resolução de saída: <b>300 DPI</b></span></div><div className="wm-modal-buttons"><button className="wm-primary" onClick={()=>downloadArt("pdf")}><FileText size={16}/> Baixar PDF</button><button className="wm-secondary" onClick={()=>downloadArt("png")}><FileImage size={16}/> PNG</button><button className="wm-secondary" onClick={()=>downloadArt("jpeg")}>JPG</button></div></div></div>}
  </div>;
}
