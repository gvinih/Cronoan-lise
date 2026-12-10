import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";

export async function GET(req: Request) {
 if (!db) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 const stageId=new URL(req.url).searchParams.get("stageId");
 if(!stageId)return NextResponse.json({error:"Informe a operação."},{status:400});
 try {
  const {rows}=await db.query(`SELECT ts.id,ts.part_code,ts.machine,ts.operator_name,ts.analyst_name,ts.studied_at,ts.status,
           COUNT(o.id)::int AS laps_count,AVG(o.observed_time_sec)::numeric(12,3) AS average_sec,
           MIN(o.observed_time_sec)::numeric(12,3) AS min_sec,MAX(o.observed_time_sec)::numeric(12,3) AS max_sec
    FROM time_studies ts LEFT JOIN time_observations o ON o.time_study_id=ts.id
    WHERE ts.stage_id=$1 GROUP BY ts.id ORDER BY ts.studied_at DESC`,[stageId]);
  return NextResponse.json(rows);
 } catch {return NextResponse.json({error:"Não foi possível consultar os estudos desta operação."},{status:500});}
}
export async function POST(req: Request) {
 if (!db) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 let client;
 try {
  const body=await req.json(),stageId=String(body.stageId??"").trim(),partId=String(body.partId??"").trim()||null;
  const machine=String(body.machine??"").trim(),operator=String(body.operator??"").trim(),analyst=String(body.analyst??"").trim();
  const laps=Array.isArray(body.laps)?body.laps:[];
  if(!stageId||!machine||!operator||!analyst)return NextResponse.json({error:"Selecione a operação e preencha máquina, operador e responsável pelo estudo."},{status:400});
  if(!laps.length||laps.some((x:unknown)=>typeof x!=="number"||!Number.isFinite(x)||x<=0))return NextResponse.json({error:"Registre ao menos uma volta válida."},{status:400});
  client=await db.connect();await client.query("BEGIN");
  const stage=await client.query(`SELECT s.id,s.code,s.default_machine,f.id AS family_id,f.code AS family_code,f.name AS family_name
   FROM stages s JOIN flowchart_revisions r ON r.id=s.flowchart_revision_id JOIN flowcharts fc ON fc.id=r.flowchart_id JOIN families f ON f.id=fc.family_id
   WHERE s.id=$1 FOR SHARE OF s`,[stageId]);
  if(!stage.rowCount)throw new Error("A operação selecionada não existe mais no fluxo.");
  let finalPartCode=String(body.partCode??"").trim(),stagePartId=null;
  if(partId){
   const part=await client.query("SELECT id,code,family_id FROM parts WHERE id=$1 AND family_id=$2 AND is_active=true",[partId,stage.rows[0].family_id]);
   if(!part.rowCount)throw new Error("A peça selecionada não pertence à família desta operação.");
   finalPartCode=part.rows[0].code;
   const link=await client.query("INSERT INTO stage_parts(stage_id,part_id) VALUES($1,$2) ON CONFLICT(stage_id,part_id) DO UPDATE SET stage_id=EXCLUDED.stage_id RETURNING id",[stageId,partId]);
   stagePartId=link.rows[0].id;
  }
  if(!finalPartCode)throw new Error("Selecione ou informe a peça.");
  const study=await client.query("INSERT INTO time_studies(stage_part_id,stage_id,part_id,part_code,machine,operator_name,analyst_name,analyst,operator_reference,method,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$6,'Cronômetro do aplicativo',NULL) RETURNING id,studied_at",
   [stagePartId,stageId,partId,finalPartCode,machine,operator,analyst]);
  for(let i=0;i<laps.length;i++)await client.query("INSERT INTO time_observations(time_study_id,observation_no,observed_time_sec,observed_at) VALUES($1,$2,$3,now())",[study.rows[0].id,i+1,laps[i]]);
  await client.query("COMMIT");
  return NextResponse.json({id:study.rows[0].id,studiedAt:study.rows[0].studied_at,lapsSaved:laps.length,familyCode:stage.rows[0].family_code,stageCode:stage.rows[0].code},{status:201});
 } catch(e:unknown) {
  if(client)await client.query("ROLLBACK").catch(()=>undefined);
  return NextResponse.json({error:e instanceof Error?e.message:"Não foi possível salvar a cronoanálise."},{status:400});
 } finally {client?.release();}
}
