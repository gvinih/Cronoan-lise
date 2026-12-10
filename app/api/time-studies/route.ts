import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";

export async function GET(req: Request) {
 if (!db) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 const stageId=new URL(req.url).searchParams.get("stageId");
 if(!stageId)return NextResponse.json({error:"Informe a operação."},{status:400});
 try {
  const {rows}=await db.query(
   `SELECT ts.id,ts.part_code,ts.machine,ts.operator_name,ts.analyst_name,ts.studied_at,ts.status,
           COUNT(o.id)::int AS laps_count,AVG(o.observed_time_sec)::numeric(12,3) AS average_sec,
           MIN(o.observed_time_sec)::numeric(12,3) AS min_sec,MAX(o.observed_time_sec)::numeric(12,3) AS max_sec
    FROM time_studies ts LEFT JOIN time_observations o ON o.time_study_id=ts.id
    WHERE ts.stage_id=$1 GROUP BY ts.id ORDER BY ts.studied_at DESC`,[stageId]);
  return NextResponse.json(rows);
 } catch {return NextResponse.json({error:"Não foi possível consultar os estudos desta operação. Verifique a migração 003."},{status:500});}
}

export async function POST(req: Request) {
 if (!db) return NextResponse.json({ error: "Configure DATABASE_URL no ambiente do servidor." }, { status: 503 });
 let client;
 try {
  const body=await req.json(), stageId=String(body.stageId??"").trim()||null;
  const partCode=String(body.partCode??"").trim(),machine=String(body.machine??"").trim(),operator=String(body.operator??"").trim(),analyst=String(body.analyst??"").trim();
  const laps=Array.isArray(body.laps)?body.laps:[];
  if(!partCode||!machine||!operator||!analyst)return NextResponse.json({error:"Preencha peça, máquina, operador e responsável pelo estudo."},{status:400});
  if(!laps.length||laps.some((x:unknown)=>typeof x!=="number"||!Number.isFinite(x)||x<=0))return NextResponse.json({error:"Registre ao menos uma volta válida."},{status:400});
  client=await db.connect();await client.query("BEGIN");
  const study=await client.query(
   "INSERT INTO time_studies(stage_part_id,stage_id,part_code,machine,operator_name,analyst_name,analyst,operator_reference,method,notes) VALUES(NULL,$1,$2,$3,$4,$5,$5,$4,'Cronômetro do aplicativo',NULL) RETURNING id,studied_at",
   [stageId,partCode,machine,operator,analyst]);
  for(let i=0;i<laps.length;i++)await client.query("INSERT INTO time_observations(time_study_id,observation_no,observed_time_sec,observed_at) VALUES($1,$2,$3,now())",[study.rows[0].id,i+1,laps[i]]);
  await client.query("COMMIT");
  return NextResponse.json({id:study.rows[0].id,studiedAt:study.rows[0].studied_at,lapsSaved:laps.length},{status:201});
 } catch {
  if(client)await client.query("ROLLBACK").catch(()=>undefined);
  return NextResponse.json({error:"Não foi possível salvar. Confirme se as migrações 002 e 003 foram aplicadas."},{status:500});
 } finally {client?.release();}
}
