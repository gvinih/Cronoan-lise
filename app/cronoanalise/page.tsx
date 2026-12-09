"use client";
import { FormEvent, useEffect, useRef, useState } from "react";

type Family = { id: string; code: string; name: string };
const fmt = (ms: number) => {
  const cent = Math.floor(ms / 10) % 100;
  const total = Math.floor(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2,"0")}:${String(total % 60).padStart(2,"0")}.${String(cent).padStart(2,"0")}`;
};
export default function CronoanalisePage() {
  const [families,setFamilies] = useState<Family[]>([]);
  const [family,setFamily] = useState("");
  const [partCode,setPartCode] = useState("");
  const [machine,setMachine] = useState("");
  const [operator,setOperator] = useState("");
  const [analyst,setAnalyst] = useState("");
  const [laps,setLaps] = useState<number[]>([]);
  const [elapsed,setElapsed] = useState(0);
  const [running,setRunning] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const startAt = useRef(0);
  const base = useRef(0);
  useEffect(() => { fetch("/api/families").then(r=>r.json()).then(d=>{if(Array.isArray(d))setFamilies(d)}).catch(()=>{}); }, []);
  useEffect(() => {
    if (!running) return;
    const tick = () => setElapsed(base.current + performance.now() - startAt.current);
    const id = window.setInterval(tick, 30);
    return () => window.clearInterval(id);
  }, [running]);
  function start() { if (running) return; startAt.current = performance.now(); setRunning(true); setError(""); }
  function pause() { if (!running) return; base.current += performance.now() - startAt.current; setElapsed(base.current); setRunning(false); }
  function lap() {
    const now = performance.now();
    const total = running ? base.current + now - startAt.current : base.current;
    const previous = laps.reduce((a,b)=>a+b,0);
    const split = total - previous;
    if (split <= 0) return;
    setLaps(old=>[...old,Number((split/1000).toFixed(3))]);
  }
  function reset() { setRunning(false); base.current=0; startAt.current=0; setElapsed(0); setLaps([]); }
  async function save(e: FormEvent) {
    e.preventDefault(); pause(); setBusy(true); setError(""); setMessage("");
    try {
      const r=await fetch("/api/time-studies",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({partCode,machine,operator,analyst,laps})});
      const d=await r.json(); if(!r.ok) throw new Error(d.error||"Falha ao salvar.");
      setMessage(`Estudo salvo. ${d.lapsSaved} volta(s) registrada(s).`); reset();
    } catch(e) { setError(e instanceof Error?e.message:"Falha ao salvar."); }
    finally { setBusy(false); }
  }
  return <main className="wrap">
    <header><a className="back" href="/">← Famílias</a><div><b>APP Cronoanálise</b><small>Registro de tempos</small></div><span className="tag">ESTUDO</span></header>
    <section className="hero"><label>ESTUDO DE TEMPOS</label><h1>Nova cronoanálise</h1><p>Identifique a operação, cronometre cada ciclo e salve as voltas para análise posterior.</p></section>
    <form className="panel study-form" onSubmit={save}>
      <label>Família (opcional)<select value={family} onChange={e=>setFamily(e.target.value)}><option value="">Selecione a família</option>{families.map(f=><option key={f.id} value={f.id}>{f.code} — {f.name}</option>)}</select></label>
      <div className="fields">
        <label>Código da peça<input value={partCode} onChange={e=>setPartCode(e.target.value)} placeholder="Ex.: PEÇA-001" required/></label>
        <label>Máquina<input value={machine} onChange={e=>setMachine(e.target.value)} placeholder="Ex.: Torno 02" required/></label>
        <label>Operador<input value={operator} onChange={e=>setOperator(e.target.value)} placeholder="Quem executa a operação" required/></label>
        <label>Responsável pelo estudo<input value={analyst} onChange={e=>setAnalyst(e.target.value)} placeholder="Quem está cronometrando" required/></label>
      </div>
      <section className="stopwatch">
        <label>CRONÔMETRO</label><strong className="clock">{fmt(elapsed)}</strong>
        <div className="timer-actions">
          {!running ? <button type="button" onClick={start}>{elapsed ? "Continuar" : "Iniciar"}</button> : <button type="button" onClick={pause}>Pausar</button>}
          <button type="button" className="light" onClick={lap} disabled={elapsed===0}>Registrar volta</button>
          <button type="button" className="light" onClick={reset}>Zerar</button>
        </div>
        <p className="hint">Use “Registrar volta” ao terminar cada ciclo. Cada volta é salva como uma observação independente.</p>
      </section>
      <div className="heading"><h2>Voltas registradas</h2><b>{laps.length} ciclos</b></div>
      {laps.length ? <div className="lap-list">{laps.map((v,i)=><div className="lap" key={i}><span>Volta {i+1}</span><b>{v.toFixed(3)} s</b></div>)}</div> : <p className="empty">Nenhuma volta registrada ainda.</p>}
      {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="success" role="status">{message}</p>}
      <button className="save-study" type="submit" disabled={busy||running||!laps.length}>{busy?"Salvando…":"Salvar cronoanálise"}</button>
    </form>
    <footer>Os tempos são armazenados em segundos. Para salvar, aplique a migração database/migrations/002_operational_studies.sql no banco.</footer>
  </main>;
}
