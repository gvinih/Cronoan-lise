"use client";
import { FormEvent, useEffect, useRef, useState } from "react";

type Family={id:string;code:string;name:string};
type Flow={id:string;name:string;revision_id:string;revision_code:string};
type Stage={id:string;code:string;name:string;sector:string|null;default_machine:string|null;standard_time_sec:number|null};
type Part={id:string;code:string;name:string;variant:string|null};
const fmt=(ms:number)=>{const cent=Math.floor(ms/10)%100,total=Math.floor(ms/1000);return `${String(Math.floor(total/60)).padStart(2,"0")}:${String(total%60).padStart(2,"0")}.${String(cent).padStart(2,"0")}`;};

export default function CronoanalisePage(){
 const [families,setFamilies]=useState<Family[]>([]);
 const [familyId,setFamilyId]=useState("");
 const [flow,setFlow]=useState<Flow|null>(null);
 const [stages,setStages]=useState<Stage[]>([]);
 const [stageId,setStageId]=useState("");
 const [parts,setParts]=useState<Part[]>([]);
 const [partId,setPartId]=useState("");
 const [partCode,setPartCode]=useState("");
 const [machine,setMachine]=useState("");
 const [operator,setOperator]=useState("");
 const [analyst,setAnalyst]=useState("");
 const [newPart,setNewPart]=useState(false);
 const [newPartCode,setNewPartCode]=useState("");
 const [newPartName,setNewPartName]=useState("");
 const [laps,setLaps]=useState<number[]>([]);
 const [elapsed,setElapsed]=useState(0);
 const [running,setRunning]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const startAt=useRef(0),base=useRef(0);
 const selectedStage=stages.find(s=>s.id===stageId)||null;
 useEffect(()=>{void loadFamilies();},[]);
 useEffect(()=>{if(!running)return;const tick=()=>setElapsed(base.current+performance.now()-startAt.current);const id=window.setInterval(tick,30);return()=>window.clearInterval(id);},[running]);
 async function loadFamilies(){
  try{const r=await fetch("/api/families");const d=await r.json();if(!r.ok)throw Error(d.error);setFamilies(d);const params=new URLSearchParams(window.location.search);const requested=params.get("stageId");if(requested){setStageId(requested);}}catch(e){setError(e instanceof Error?e.message:"Falha ao carregar famílias.");}
 }
 useEffect(()=>{if(families.length&&stageId&&!familyId){void findFamilyForStage(stageId);}},[families,stageId,familyId]);
 async function findFamilyForStage(id:string){
  for(const f of families){const r=await fetch("/api/flowcharts?familyId="+encodeURIComponent(f.id));if(!r.ok)continue;const fs=await r.json();for(const fl of fs){const sr=await fetch("/api/stages?revisionId="+encodeURIComponent(fl.revision_id));if(!sr.ok)continue;const ss=await sr.json();if(ss.some((s:Stage)=>s.id===id)){const pr=await fetch("/api/parts?familyId="+encodeURIComponent(f.id));const ps=await pr.json();setParts(pr.ok?ps:[]);setFamilyId(f.id);setFlow(fl);setStages(ss);setMachine(ss.find((s:Stage)=>s.id===id)?.default_machine||"");return;}}}
 }
 async function chooseFamily(id:string){
  setFamilyId(id);setFlow(null);setStages([]);setStageId("");setParts([]);setPartId("");setPartCode("");setMachine("");
  if(!id)return;
  try{const [fr,pr]=await Promise.all([fetch("/api/flowcharts?familyId="+encodeURIComponent(id)),fetch("/api/parts?familyId="+encodeURIComponent(id))]);const fs=await fr.json(),ps=await pr.json();if(!fr.ok)throw Error(fs.error);if(!pr.ok)throw Error(ps.error);const f=fs[0]||null;setFlow(f);setParts(ps);if(f){const sr=await fetch("/api/stages?revisionId="+encodeURIComponent(f.revision_id));const ss=await sr.json();if(!sr.ok)throw Error(ss.error);setStages(ss);}}catch(e){setError(e instanceof Error?e.message:"Falha ao carregar fluxo e peças.");}
 }
 function chooseStage(id:string){setStageId(id);const s=stages.find(x=>x.id===id);setMachine(s?.default_machine||"");}
 function choosePart(id:string){setPartId(id);const p=parts.find(x=>x.id===id);setPartCode(p?p.code+(p.variant?" · "+p.variant:""):"");}
 async function addPart(){if(!familyId)return;try{const r=await fetch("/api/parts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({familyId,code:newPartCode,name:newPartName})});const d=await r.json();if(!r.ok)throw Error(d.error);setParts(a=>[...a,d]);setPartId(d.id);setPartCode(d.code);setNewPart(false);setNewPartCode("");setNewPartName("");setError("");}catch(e){setError(e instanceof Error?e.message:"Não foi possível cadastrar a peça.");}}
 function start(){if(running)return;startAt.current=performance.now();setRunning(true);setError("");}
 function pause(){if(!running)return;base.current+=performance.now()-startAt.current;setElapsed(base.current);setRunning(false);}
 function lap(){const now=performance.now(),cycle=running?base.current+now-startAt.current:base.current;if(cycle<=0)return;setLaps(old=>[...old,Number((cycle/1000).toFixed(3))]);base.current=0;setElapsed(0);if(running)startAt.current=now;}
 function reset(){setRunning(false);base.current=0;startAt.current=0;setElapsed(0);setLaps([]);}
 async function save(e:FormEvent){
  e.preventDefault();if(running)pause();setBusy(true);setError("");setMessage("");
  try{const r=await fetch("/api/time-studies",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({stageId,partId:partId||null,partCode,machine,operator,analyst,laps})});const d=await r.json();if(!r.ok)throw Error(d.error||"Falha ao salvar.");setMessage(`Estudo salvo e vinculado a ${d.familyCode} · ${d.stageCode}. ${d.lapsSaved} ciclo(s) registrado(s).`);reset();}
  catch(e){setError(e instanceof Error?e.message:"Falha ao salvar.");}finally{setBusy(false);}
 }
 const selectedFamily=families.find(f=>f.id===familyId);
 return <main className="wrap">
  <header><a className="back" href="/">← Painel</a><div><b>APP Cronoanálise</b><small>Registro de tempos</small></div><span className="tag">ESTUDO</span></header>
  <section className="hero"><label>ESTUDO DE TEMPOS</label><h1>Nova cronoanálise</h1><p>Selecione a família e a operação. Os dados do processo serão recuperados automaticamente do fluxograma.</p></section>
  <form className="panel study-form" onSubmit={save}>
   <div className="heading"><h2>Vinculação com o processo</h2><b>01 · PROCESSO</b></div>
   <div className="fields">
    <label>Família<select value={familyId} onChange={e=>void chooseFamily(e.target.value)} required><option value="">Selecione a família</option>{families.map(f=><option key={f.id} value={f.id}>{f.code} · {f.name}</option>)}</select></label>
    <label>Operação<select value={stageId} onChange={e=>chooseStage(e.target.value)} required disabled={!familyId}><option value="">Selecione a operação</option>{stages.map(s=><option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</select></label>
   </div>
   {selectedStage&&<div className="process-context"><b>{selectedFamily?.name} · {selectedStage.code} – {selectedStage.name}</b><span>Setor: {selectedStage.sector||"Não definido no cadastro"}</span><span>Tempo padrão: {selectedStage.standard_time_sec==null?"Não definido":Number(selectedStage.standard_time_sec).toFixed(3)+" s"}</span>{flow&&<small>Fluxo: {flow.name} · Revisão {flow.revision_code}</small>}</div>}
   <div className="heading"><h2>Dados da coleta</h2><b>02 · IDENTIFICAÇÃO</b></div>
   <div className="fields">
    <label>Peça / variante{parts.length?<select value={partId} onChange={e=>choosePart(e.target.value)} required><option value="">Selecione a peça</option>{parts.map(p=><option key={p.id} value={p.id}>{p.code} · {p.name}{p.variant?" ("+p.variant+")":""}</option>)}</select>:<input value={partCode} onChange={e=>setPartCode(e.target.value)} placeholder="Cadastre ou informe o código" required/>}</label>
    <label>Máquina<input value={machine} onChange={e=>setMachine(e.target.value)} placeholder={selectedStage?.default_machine||"Informe a máquina"} required/></label>
    <label>Operador<input value={operator} onChange={e=>setOperator(e.target.value)} placeholder="Quem executa a operação" required/></label>
    <label>Responsável pelo estudo<input value={analyst} onChange={e=>setAnalyst(e.target.value)} placeholder="Quem está cronometrando" required/></label>
   </div>
   {familyId&&<div className="part-actions"><button type="button" className="light" onClick={()=>setNewPart(v=>!v)}>{newPart?"Cancelar cadastro":"＋ Cadastrar peça nesta família"}</button>{newPart&&<div className="fields"><label>Código<input value={newPartCode} onChange={e=>setNewPartCode(e.target.value)} required/></label><label>Nome<input value={newPartName} onChange={e=>setNewPartName(e.target.value)} required/></label><button type="button" onClick={()=>void addPart()}>Salvar peça</button></div>}</div>}
   <section className="stopwatch"><label>CRONÔMETRO</label><strong className="clock">{fmt(elapsed)}</strong><div className="timer-actions">{!running?<button type="button" onClick={start}>{elapsed?"Continuar":"Iniciar"}</button>:<button type="button" onClick={pause}>Pausar</button>}<button type="button" className="light" onClick={lap} disabled={elapsed===0}>Registrar ciclo</button><button type="button" className="light" onClick={reset}>Zerar</button></div><p className="hint">Ao concluir cada peça, registre o ciclo. O cronômetro zera automaticamente e começa a medir o próximo ciclo.</p></section>
   <div className="heading"><h2>Voltas registradas</h2><b>{laps.length} ciclos</b></div>
   {laps.length?<div className="lap-list">{laps.map((v,i)=><div className="lap" key={i}><span>Volta {i+1}</span><b>{v.toFixed(3)} s</b></div>)}</div>:<p className="empty">Nenhuma volta registrada ainda.</p>}
   {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="success" role="status">{message}</p>}
   <button className="save-study" type="submit" disabled={busy||running||!laps.length||!familyId||!stageId}>{busy?"Salvando…":"Salvar cronoanálise"}</button>
  </form>
  <footer>O estudo fica vinculado à família, ao fluxo e à operação selecionada. Os ciclos são armazenados em segundos.</footer>
 </main>;
}
