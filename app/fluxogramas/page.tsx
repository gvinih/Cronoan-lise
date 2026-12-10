"use client";
import { FormEvent, useEffect, useState } from "react";

type Family = { id: string; code: string; name: string };
type Flowchart = { id: string; code: string; name: string; revision_id: string; revision_code: string; status: string; stages_count: number };
type Stage = { id: string; code: string; name: string; sequence_no: number; description: string | null };

export default function FluxogramasPage() {
  const [families, setFamilies] = useState<Family[]>([]);
  const [familyId, setFamilyId] = useState("");
  const [flows, setFlows] = useState<Flowchart[]>([]);
  const [active, setActive] = useState<Flowchart | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [flowCode, setFlowCode] = useState("");
  const [flowName, setFlowName] = useState("");
  const [stageCode, setStageCode] = useState("");
  const [stageName, setStageName] = useState("");
  const [stageDescription, setStageDescription] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadFamilies() {
    const r = await fetch("/api/families"); const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Falha ao carregar famílias.");
    setFamilies(d); if (!familyId && d.length) setFamilyId(d[0].id);
  }
  async function loadFlows(id: string) {
    if (!id) { setFlows([]); setActive(null); return; }
    const r = await fetch("/api/flowcharts?familyId=" + encodeURIComponent(id)); const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Falha ao carregar fluxogramas.");
    setFlows(d); setActive(null); setStages([]);
  }
  async function loadStages(flow: Flowchart) {
    setActive(flow);
    const r = await fetch("/api/stages?revisionId=" + encodeURIComponent(flow.revision_id)); const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Falha ao carregar etapas.");
    setStages(d);
  }
  useEffect(() => { void loadFamilies().catch(e => setError(e.message)); }, []);
  useEffect(() => { if (familyId) void loadFlows(familyId).catch(e => setError(e.message)); }, [familyId]);

  async function createFlow(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch("/api/flowcharts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ familyId, code: flowCode, name: flowName }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error);
      setFlowCode(""); setFlowName(""); await loadFlows(familyId); await loadStages(d);
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao criar fluxograma."); }
    finally { setBusy(false); }
  }
  async function createStage(e: FormEvent) {
    e.preventDefault(); if (!active) return; setBusy(true); setError("");
    try {
      const r = await fetch("/api/stages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revisionId: active.revision_id, code: stageCode, name: stageName, description: stageDescription }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error);
      setStageCode(""); setStageName(""); setStageDescription(""); await loadStages(active);
      setFlows(old => old.map(f => f.id === active.id ? { ...f, stages_count: f.stages_count + 1 } : f));
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao criar etapa."); }
    finally { setBusy(false); }
  }
  return <main className="wrap">
    <header><a className="back" href="/">← Início</a><div><b>APP Cronoanálise</b><small>Engenharia de processos · Fluxogramas</small></div><span className="tag">PROCESSOS</span></header>
    <section className="hero"><label>MAPEAMENTO DO PROCESSO</label><h1>Fluxogramas</h1><p>Organize o roteiro de fabricação por família, crie revisões e cadastre as operações na sequência em que acontecem.</p></section>
    <section className="panel flow-toolbar">
      <label>FAMÍLIA DO PRODUTO</label>
      <select value={familyId} onChange={e => setFamilyId(e.target.value)} disabled={!families.length}>
        {families.length ? families.map(f => <option key={f.id} value={f.id}>{f.code} · {f.name}</option>) : <option value="">Nenhuma família cadastrada</option>}
      </select>
    </section>
    <section className="flow-layout">
      <article className="panel">
        <div className="heading"><div><label>ROTEIROS CADASTRADOS</label><h2>Fluxogramas da família</h2></div><b>{flows.length}</b></div>
        {flows.length ? <div className="flow-list">{flows.map(f => <button type="button" key={f.id} className={active?.id === f.id ? "flow-item selected" : "flow-item"} onClick={() => void loadStages(f)}>
          <span className="flow-symbol">↗</span><span className="flow-name"><b>{f.name}</b><small>{f.code} · Revisão {f.revision_code}</small></span><span className="flow-count">{f.stages_count} etapas</span>
        </button>)}</div> : <p className="empty">Esta família ainda não possui fluxogramas.</p>}
        <form className="flow-create" onSubmit={createFlow}>
          <label>NOVO FLUXOGRAMA</label>
          <input value={flowCode} onChange={e => setFlowCode(e.target.value)} placeholder="Código (ex.: FLX-001)" required />
          <input value={flowName} onChange={e => setFlowName(e.target.value)} placeholder="Nome do processo" required />
          <button disabled={busy || !familyId}>{busy ? "Salvando…" : "＋ Criar fluxograma"}</button>
        </form>
      </article>
      <article className="panel flow-detail">
        {active ? <>
          <div className="heading"><div><label>ROTEIRO DE OPERAÇÕES</label><h2>{active.name}</h2></div><span className="tag">REV. {active.revision_code}</span></div>
          <p className="hint">Etapas em ordem de execução. Selecione uma etapa para acompanhar o roteiro.</p>
          {stages.length ? <div className="stage-track">{stages.map((s, i) => <div className="stage-row" key={s.id}>
            <span className="stage-number">{String(s.sequence_no).padStart(2, "0")}</span><span className="stage-connector" aria-hidden="true"></span>
            <div className="stage-card"><b>{s.name}</b><small>{s.code}{s.description ? " · " + s.description : ""}</small></div>
          </div>)}</div> : <p className="empty">Adicione a primeira operação para montar o fluxograma.</p>}
          <form className="stage-create" onSubmit={createStage}>
            <label>NOVA ETAPA / OPERAÇÃO</label>
            <div className="stage-fields"><input value={stageCode} onChange={e => setStageCode(e.target.value)} placeholder="Código" required/><input value={stageName} onChange={e => setStageName(e.target.value)} placeholder="Nome da operação" required/></div>
            <input value={stageDescription} onChange={e => setStageDescription(e.target.value)} placeholder="Descrição (opcional)"/>
            <button disabled={busy}>{busy ? "Salvando…" : "＋ Adicionar etapa"}</button>
          </form>
        </> : <div className="flow-empty"><div className="flow-empty-icon">⌁</div><h2>Selecione ou crie um fluxograma</h2><p>O roteiro de operações aparecerá aqui, com as etapas na ordem de execução.</p></div>}
      </article>
    </section>
    {error && <p className="error" role="alert">{error}</p>}
    <footer>Fluxogramas e etapas são gravados no PostgreSQL, vinculados à família e à revisão do processo.</footer>
  </main>;
}
