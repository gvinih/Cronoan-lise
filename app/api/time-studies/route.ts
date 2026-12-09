import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!db) return NextResponse.json({ error: "Configure DATABASE_URL no ambiente do servidor." }, { status: 503 });
  let client;
  try {
    const body = await req.json();
    const partCode = String(body.partCode ?? "").trim();
    const machine = String(body.machine ?? "").trim();
    const operator = String(body.operator ?? "").trim();
    const analyst = String(body.analyst ?? "").trim();
    const laps = Array.isArray(body.laps) ? body.laps : [];
    if (!partCode || !machine || !operator || !analyst) return NextResponse.json({ error: "Preencha peça, máquina, operador e responsável pelo estudo." }, { status: 400 });
    if (!laps.length || laps.some((x: unknown) => typeof x !== "number" || !Number.isFinite(x) || x <= 0)) return NextResponse.json({ error: "Registre ao menos uma volta válida." }, { status: 400 });
    client = await db.connect();
    await client.query("BEGIN");
    const study = await client.query(
      "INSERT INTO time_studies(stage_part_id, part_code, machine, operator_name, analyst_name, analyst, operator_reference, method, notes) VALUES(NULL,$1,$2,$3,$4,$4,$3,'Cronômetro do aplicativo',NULL) RETURNING id, studied_at",
      [partCode, machine, operator, analyst]
    );
    for (let i = 0; i < laps.length; i++) {
      await client.query("INSERT INTO time_observations(time_study_id, observation_no, observed_time_sec, observed_at) VALUES($1,$2,$3,now())", [study.rows[0].id, i + 1, laps[i]]);
    }
    await client.query("COMMIT");
    return NextResponse.json({ id: study.rows[0].id, studiedAt: study.rows[0].studied_at, lapsSaved: laps.length }, { status: 201 });
  } catch {
    if (client) await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Não foi possível salvar. Confirme se a migração 002 foi aplicada." }, { status: 500 });
  } finally {
    client?.release();
  }
}
