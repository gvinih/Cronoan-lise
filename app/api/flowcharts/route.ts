import { NextResponse } from "next/server";
import { Pool } from "pg";
export const runtime = "nodejs";
const url = process.env.DATABASE_URL;
const pool = url ? new Pool({ connectionString: url, ssl: url.includes("localhost") ? false : { rejectUnauthorized: false }, max: 5 }) : null;

export async function GET(req: Request) {
  if (!pool) return NextResponse.json({ error: "Configure DATABASE_URL no ambiente do servidor." }, { status: 503 });
  const { searchParams } = new URL(req.url);
  const familyId = searchParams.get("familyId");
  if (!familyId) return NextResponse.json({ error: "Informe a família." }, { status: 400 });
  try {
    const { rows } = await pool.query(
      `SELECT f.id, f.code, f.name, f.description,
              r.id AS revision_id, r.revision_code, r.status,
              COUNT(s.id)::int AS stages_count
       FROM flowcharts f
       LEFT JOIN LATERAL (
         SELECT id, revision_code, status FROM flowchart_revisions
         WHERE flowchart_id = f.id ORDER BY created_at DESC LIMIT 1
       ) r ON true
       LEFT JOIN stages s ON s.flowchart_revision_id = r.id
       WHERE f.family_id = $1
       GROUP BY f.id, r.id, r.revision_code, r.status
       ORDER BY f.name`, [familyId]
    );
    return NextResponse.json(rows);
  } catch {
    return NextResponse.json({ error: "Não foi possível consultar os fluxogramas. Verifique se database/schema.sql foi aplicado." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!pool) return NextResponse.json({ error: "Configure DATABASE_URL no ambiente do servidor." }, { status: 503 });
  const client = await pool.connect();
  try {
    const body = await req.json();
    const familyId = String(body.familyId ?? "").trim();
    const code = String(body.code ?? "").trim();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim() || null;
    if (!familyId || !code || !name) return NextResponse.json({ error: "Família, código e nome são obrigatórios." }, { status: 400 });
    await client.query("BEGIN");
    const result = await client.query(
      "INSERT INTO flowcharts(family_id, code, name, description) VALUES($1,$2,$3,$4) RETURNING id, code, name",
      [familyId, code, name, description]
    );
    const revision = await client.query(
      "INSERT INTO flowchart_revisions(flowchart_id, revision_code, status) VALUES($1,'A','draft') RETURNING id, revision_code, status",
      [result.rows[0].id]
    );
    await client.query("COMMIT");
    return NextResponse.json({ ...result.rows[0], revision_id: revision.rows[0].id, revision_code: revision.rows[0].revision_code, status: revision.rows[0].status, stages_count: 0 }, { status: 201 });
  } catch (e: unknown) {
    await client.query("ROLLBACK").catch(() => undefined);
    const duplicate = typeof e === "object" && e !== null && "code" in e && e.code === "23505";
    return NextResponse.json({ error: duplicate ? "Já existe um fluxograma com esse código nesta família." : "Falha ao criar o fluxograma." }, { status: 400 });
  } finally { client.release(); }
}
