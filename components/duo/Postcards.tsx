import { ArrowLeft, ArrowRight, Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { stages } from "./routes";
import { makePostcard } from "./postcard";
import { makeTrophy } from "./trophy";

// Only open on demand. Long-pressing the preview also works on touch browsers
// without a reliable file-download implementation.
export function Postcards({levels,start,close}:{
  levels:number[];start:number;close:()=>void;
}) {
  const box=useRef<HTMLDialogElement>(null);
  const [photo,setPhoto]=useState<{level:number;url:string}>();
  const [index,setIndex]=useState(()=>Math.max(0,levels.indexOf(start)));
  const level=levels[index]??start;
  const flip=(delta:number)=>setIndex(i=>(i+delta+levels.length)%levels.length);
  const stage=stages[level];
  const label=stage?stage.city+" · "+stage.title:"首领连战 · 六连胜";
  const src=photo?.level===level ? photo.url : undefined;
  useEffect(()=>{
    const dialog=box.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  useEffect(()=>{
    let url="",stale=false;
    const picture=level===stages.length?makeTrophy():makePostcard(level);
    picture.toBlob(blob=>{
      if(!blob || stale)return;
      url=URL.createObjectURL(blob);
      setPhoto({level,url});
    },"image/png");
    return ()=>{stale=true;if(url)URL.revokeObjectURL(url)};
  },[level]);

  return <dialog ref={box} className="duo-postcards" aria-label="我们的通关明信片"
    onKeyDown={e=>{
      if(e.key==="ArrowLeft")flip(-1);
      if(e.key==="ArrowRight")flip(1);
    }}
    onCancel={e=>{e.preventDefault();e.stopPropagation();close()}}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div>
      <header><span>通关明信片　{index+1} / {levels.length}</span>
        <button type="button" aria-label="收起明信片" onClick={close}><X size={21}/></button></header>
      <img alt={label} src={src} width={2064} height={1376}/>
      <footer>
        {levels.length>1 && <button type="button" aria-label="上一张" onClick={()=>flip(-1)}><ArrowLeft/></button>}
        <a className="duo-save" href={src} download={`奔向你-0${level+1}-${label.replace(" · ","-")}.png`}>
          <Download size={18}/>{stage?"保存这张明信片":"保存金色纪念卡"}
        </a>
        {levels.length>1 && <button type="button" aria-label="下一张" onClick={()=>flip(1)}><ArrowRight/></button>}
      </footer>
    </div>
  </dialog>;
}
