import { NextResponse } from "next/server";
import { Pool } from "pg";
export const runtime = "nodejs";
const url = process.env.DATABASE_URL;
const pool = url ? new Pool({ connectionString: url, ssl: url.includes("localhost") ? false : { rejectUnauthorized: false }, max: 5 }) : null;

export async function GET(req: Request) {
  if (!pool) return NextResponse.json({ error: "Configure DATABASE_URL no ambiente do servidor." }, { status: 503 });
  const revisionId = new URL(req.url).searchParams.get("revisionId");
  if (!revisionId) return NextResponse.json({ error: "Informe a revisão do fluxograma." }, { status: 400 });
  try {
    const { rows } = await pool.query(
      "SELECT id, code, name, sequence_no, description, standard_time_sec, COALESCE(NULLIF(sector, ''), name) AS sector, default_machine FROM stages WHERE flowchart_revision_id=$1 ORDER BY sequence_no",
      [revisionId]
    );
    return NextResponse.json(rows);
  } catch {
    return NextResponse.json({ error: "Não foi possível consultar as etapas." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!pool) return NextResponse.json({ error: "Configure DATABASE_URL no ambiente do servidor." }, { status: 503 });
  try {
    const body = await req.json();
    const revisionId = String(body.revisionId ?? "").trim();
    const code = String(body.code ?? "").trim();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim() || null;
    if (!revisionId || !code || !name) return NextResponse.json({ error: "Revisão, código e nome são obrigatórios." }, { status: 400 });
    const result = await pool.query(
      "INSERT INTO stages(flowchart_revision_id, code, name, sequence_no, description, standard_time_sec, sector, default_machine) VALUES($1,$2,$3,COALESCE((SELECT MAX(sequence_no)+1 FROM stages WHERE flowchart_revision_id=$1),1),$4,$5,$6,$7) RETURNING id, code, name, sequence_no, description, standard_time_sec, sector, default_machine",
      [revisionId, code, name, description, body.standardTimeSec || null, String(body.sector??"").trim()||null, String(body.defaultMachine??"").trim()||null]
    );
    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (e: unknown) {
    const duplicate = typeof e === "object" && e !== null && "code" in e && e.code === "23505";
    return NextResponse.json({ error: duplicate ? "Já existe uma etapa com esse código ou sequência." : "Falha ao cadastrar a etapa." }, { status: 400 });
  }
}
