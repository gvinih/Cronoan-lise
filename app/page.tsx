"use client";
import { FormEvent, useEffect, useState } from "react";
type Family={id:string;code:string;name:string;description:string|null;parts_count?:number};
type Stage={id:string;code:string;name:string;sequence_no:number;description:string|null};
type Flow={id:string;code:string;name:string;revision_id:string;revision_code:string;stages_count:number};
type Study={id:string;part_code:string|null;machine:string|null;operator_name:string|null;analyst_name:string|null;studied_at:string;status:string;laps_count:number;average_sec:number|null;min_sec:number|null;max_sec:number|null};
export default function Home(){
 const [items,setItems]=useState<Family[]>([]),[code,setCode]=useState(""),[name,setName]=useState(""),[description,setDescription]=useState("");
 const [flowName,setFlowName]=useState("Processo de fabricação"),[draftStages,setDraftStages]=useState([{code:"OP-10",name:"",description:""}]);
 const [selected,setSelected]=useState<Family|null>(null),[flow,setFlow]=useState<Flow|null>(null),[stages,setStages]=useState<Stage[]>([]);
 const [selectedStage,setSelectedStage]=useState<Stage|null>(null),[studies,setStudies]=useState<Study[]>([]),[studiesLoading,setStudiesLoading]=useState(false);
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function load(){try{const r=await fetch("/api/families");const d=await r.json();if(!r.ok)throw Error(d.error);setItems(d);}catch(e){setError(e instanceof Error?e.message:"Falha de conexão.");}}
 useEffect(()=>{void load();},[]);
 function addStage(){setDraftStages(s=>[...s,{code:"OP-"+String((s.length+1)*10),name:"",description:""}]);}
 function changeStage(i:number,key:"code"|"name"|"description",value:string){setDraftStages(s=>s.map((x,n)=>n===i?{...x,[key]:value}:x));}
 async function showFlow(f:Family){setSelected(f);setFlow(null);setStages([]);setSelectedStage(null);setStudies([]);setError("");try{const r=await fetch("/api/flowcharts?familyId="+encodeURIComponent(f.id));const d=await r.json();if(!r.ok)throw Error(d.error);if(d[0]){setFlow(d[0]);const sr=await fetch("/api/stages?revisionId="+encodeURIComponent(d[0].revision_id));const sd=await sr.json();if(!sr.ok)throw Error(sd.error);setStages(sd);}}catch(e){setError(e instanceof Error?e.message:"Falha ao abrir fluxo.");}}
 async function showStudies(s:Stage){setSelectedStage(s);setStudies([]);setStudiesLoading(true);setError("");try{const r=await fetch("/api/time-studies?stageId="+encodeURIComponent(s.id));const d=await r.json();if(!r.ok)throw Error(d.error);setStudies(d);}catch(e){setError(e instanceof Error?e.message:"Falha ao consultar cronoanálises.");}finally{setStudiesLoading(false);}}
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await fetch("/api/families",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,name,description,flowName,stages:draftStages})});const d=await r.json();if(!r.ok)throw Error(d.error);setCode("");setName("");setDescription("");setFlowName("Processo de fabricação");setDraftStages([{code:"OP-10",name:"",description:""}]);await load();await showFlow(d);}catch(e){setError(e instanceof Error?e.message:"Falha ao salvar família e fluxo.");}finally{setBusy(false);}}
 return <main className="wrap">
 <header><div className="logo">CA</div><div><b>APP Cronoanálise</b><small>Engenharia de processos</small></div><span className="tag">MVP</span></header>
 <section className="hero"><label>GESTÃO DE PROCESSOS</label><h1>Da família ao tempo padrão.</h1><p>Cadastre a família e monte seu roteiro de fabricação no mesmo fluxo. Cada operação fica pronta para receber variantes e estudos de tempo.</p></section>
 <section className="quick-action home-actions"><a className="primary-link" href="/cronoanalise">＋ Nova cronoanálise</a></section>
 <section className="stats"><article><small>Famílias cadastradas</small><strong>{items.length}</strong></article><article><small>Peças vinculadas</small><strong>{items.reduce((n,x)=>n+(x.parts_count||0),0)}</strong></article><article><small>Banco de dados</small><strong>PostgreSQL</strong></article></section>
 <section className="grid"><article className="panel family-create-panel"><label>NOVO CADASTRO</label><h2>Família + fluxograma</h2><form onSubmit={submit}>
 <div className="fields"><label>Código da família<input value={code} onChange={e=>setCode(e.target.value)} placeholder="FAM-001" required/></label><label>Nome da família<input value={name} onChange={e=>setName(e.target.value)} placeholder="Nome da família" required/></label></div>
 <label>Descrição<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={2} placeholder="Opcional"/></label>
 <div className="flow-form-heading"><div><label>ROTEIRO DO PROCESSO</label><b>Fluxograma da família</b></div></div>
 <label>Nome do processo<input value={flowName} onChange={e=>setFlowName(e.target.value)} required/></label>
 <div className="draft-stage-list">{draftStages.map((s,i)=><div className="draft-stage" key={i}><span className="draft-stage-index">{String(i+1).padStart(2,"0")}</span><div className="draft-stage-fields"><input aria-label={"Código da operação "+(i+1)} value={s.code} onChange={e=>changeStage(i,"code",e.target.value)} placeholder="Código" required/><input aria-label={"Nome da operação "+(i+1)} value={s.name} onChange={e=>changeStage(i,"name",e.target.value)} placeholder="Nome da operação" required/><input aria-label={"Descrição da operação "+(i+1)} value={s.description} onChange={e=>changeStage(i,"description",e.target.value)} placeholder="Descrição (opcional)"/></div></div>)}</div>
 <button type="button" className="light add-stage-button" onClick={addStage}>＋ Adicionar operação</button>
 <button disabled={busy}>{busy?"Salvando…":"Cadastrar família e fluxograma"}</button>
 </form></article>
 <article className="panel"><div className="heading"><div><label>ESTRUTURA DO PRODUTO</label><h2>Famílias cadastradas</h2></div><button className="light" onClick={()=>void load()}>Atualizar</button></div>
 {items.length?items.map(x=><button type="button" className={"family family-select "+(selected?.id===x.id?"active":"")} key={x.id} onClick={()=>void showFlow(x)}><span className="badge">{x.code.slice(0,2)}</span><span className="family-info"><b>{x.name}</b><small>{x.code}{x.description?" · "+x.description:""}</small></span><span className="family-meta">{x.parts_count||0} peças</span></button>):<p className="empty">Cadastre a primeira família para iniciar.</p>}</article></section>
 {selected&&<section className="panel family-flow-panel"><div className="heading"><div><label>ROTEIRO DE FABRICAÇÃO · {selected.code}</label><h2>{flow?.name||"Fluxograma da família"}</h2></div><button className="light" onClick={()=>{setSelected(null);setFlow(null);setStages([]);}}>Fechar</button></div>
 {stages.length?<div className="visual-flow" aria-label="Fluxograma de operações"><div className="flow-start-end">INÍCIO</div>{stages.map((s,i)=><div className="visual-flow-step" key={s.id}><span className="flow-arrow" aria-hidden="true">↓</span><button type="button" className={"visual-flow-node flow-node-button "+(selectedStage?.id===s.id?"chosen":"")} onClick={()=>void showStudies(s)}><small>OPERAÇÃO {String(s.sequence_no).padStart(2,"0")} · {s.code}</small><b>{s.name}</b>{s.description&&<span>{s.description}</span>}<em>Clique para ver as cronoanálises</em></button></div>)}<span className="flow-arrow" aria-hidden="true">↓</span><div className="flow-start-end">FIM</div></div>:<p className="empty">Este fluxo ainda não tem operações cadastradas.</p>}
 {selectedStage&&<section className="operation-studies"><div className="heading"><div><label>OPERAÇÃO SELECIONADA</label><h2>{selectedStage.code} · {selectedStage.name}</h2></div><a className="primary-link" href={"/cronoanalise?stageId="+encodeURIComponent(selectedStage.id)+"&stageName="+encodeURIComponent(selectedStage.name)}>＋ Nova cronoanálise</a></div>
 <p className="hint">Consulte os estudos já registrados nesta operação ou inicie uma nova medição.</p>
 {studiesLoading?<p className="empty">Carregando cronoanálises…</p>:studies.length?<div className="operation-study-list">{studies.map(st=><article className="operation-study-item" key={st.id}><div><b>{st.part_code||"Peça não informada"} · {st.machine||"Máquina não informada"}</b><small>{new Date(st.studied_at).toLocaleString("pt-BR")} · Operador: {st.operator_name||"—"} · Analista: {st.analyst_name||"—"}</small></div><div className="study-metrics"><b>{st.laps_count} voltas</b><small>Média: {st.average_sec===null?"—":Number(st.average_sec).toFixed(3)+" s"}</small></div></article>)}</div>:<p className="empty">Ainda não existem cronoanálises para esta operação.</p>}
 </section>}
 </section>}
 {error&&<p className="error" role="alert">{error}</p>}
 <footer>Famílias, fluxogramas e operações vinculados no PostgreSQL.</footer></main>;
}
