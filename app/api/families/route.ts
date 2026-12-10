import { NextResponse } from "next/server";
import { Pool } from "pg";
export const runtime = "nodejs";
const url = process.env.DATABASE_URL;
const pool = url ? new Pool({ connectionString: url, ssl: url.includes("localhost") ? false : { rejectUnauthorized: false }, max: 5 }) : null;

export async function GET() {
 if (!pool) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 try {
  const {rows}=await pool.query(`SELECT f.id,f.code,f.name,f.description,f.daily_demand,f.available_time_sec_per_day,f.lead_time_sec,
   COUNT(DISTINCT p.id)::int AS parts_count,
   COUNT(DISTINCT fc.id)::int AS flowcharts_count
   FROM families f LEFT JOIN parts p ON p.family_id=f.id LEFT JOIN flowcharts fc ON fc.family_id=f.id
   GROUP BY f.id ORDER BY f.name`);
  return NextResponse.json(rows);
 } catch { return NextResponse.json({error:"Consulta falhou. Confirme se as migrações do banco foram aplicadas."},{status:500}); }
}
export async function POST(req: Request) {
 if (!pool) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 const client=await pool.connect();
 try {
  const b=await req.json(), code=String(b.code??"").trim(), name=String(b.name??"").trim(), description=String(b.description??"").trim()||null, flowName=String(b.flowName??"Processo de fabricação").trim();
  const stages=Array.isArray(b.stages)?b.stages:[];
  if(!code||!name||!flowName)return NextResponse.json({error:"Código, nome da família e nome do processo são obrigatórios."},{status:400});
  if(!stages.length||stages.some((s:any)=>!String(s.code??"").trim()||!String(s.name??"").trim()))return NextResponse.json({error:"Adicione pelo menos uma operação com código e nome."},{status:400});
  await client.query("BEGIN");
  const family=(await client.query("INSERT INTO families(code,name,description,daily_demand,available_time_sec_per_day,lead_time_sec) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,code,name,description,daily_demand,available_time_sec_per_day,lead_time_sec",[code,name,description,b.dailyDemand||null,b.availableTimeSecPerDay||null,b.leadTimeSec||null])).rows[0];
  const flow=(await client.query("INSERT INTO flowcharts(family_id,code,name) VALUES($1,$2,$3) RETURNING id,code,name",[family.id,code+"-FLX",flowName])).rows[0];
  const revision=(await client.query("INSERT INTO flowchart_revisions(flowchart_id,revision_code,status) VALUES($1,'A','draft') RETURNING id,revision_code",[flow.id])).rows[0];
  for(let i=0;i<stages.length;i++){const s=stages[i];await client.query("INSERT INTO stages(flowchart_revision_id,code,name,sequence_no,description,standard_time_sec,sector,default_machine) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[revision.id,String(s.code).trim(),String(s.name).trim(),i+1,String(s.description??"").trim()||null,(s.standard_time_sec ?? s.standardTimeSec) || null,String(s.sector??"").trim()||null,String(s.default_machine??"").trim()||null]);}
  await client.query("COMMIT");
  return NextResponse.json({...family,flowchart:flow,revision_id:revision.id}, {status:201});
 } catch(e: unknown) {
  await client.query("ROLLBACK").catch(()=>undefined);
  const duplicate=typeof e==="object"&&e!==null&&"code" in e&&e.code==="23505";
  return NextResponse.json({error:duplicate?"Já existe uma família, fluxo ou operação com esse código.":"Falha ao gravar família e fluxograma."},{status:400});
 } finally {client.release();}
}
export async function PUT(req: Request) {
 if (!pool) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 const client=await pool.connect();
 try {
  const b=await req.json(), id=String(b.id??"").trim(), code=String(b.code??"").trim(), name=String(b.name??"").trim();
  const description=String(b.description??"").trim()||null, flowName=String(b.flowName??"").trim();
  const stages=Array.isArray(b.stages)?b.stages:[];
  if(!id||!code||!name||!flowName)return NextResponse.json({error:"Família, código, nome e nome do fluxo são obrigatórios."},{status:400});
  if(!stages.length||stages.some((s:any)=>!String(s.code??"").trim()||!String(s.name??"").trim()))return NextResponse.json({error:"O fluxo precisa ter ao menos uma operação válida."},{status:400});
  await client.query("BEGIN");
  const family=await client.query("UPDATE families SET code=$2,name=$3,description=$4,daily_demand=$5,available_time_sec_per_day=$6,lead_time_sec=$7,updated_at=now() WHERE id=$1 RETURNING id,code,name,description,daily_demand,available_time_sec_per_day,lead_time_sec",[id,code,name,description,b.dailyDemand||null,b.availableTimeSecPerDay||null,b.leadTimeSec||null]);
  if(!family.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Família não encontrada."},{status:404});}
  const flow=await client.query("SELECT f.id,r.id AS revision_id FROM flowcharts f JOIN LATERAL (SELECT id FROM flowchart_revisions WHERE flowchart_id=f.id ORDER BY created_at DESC LIMIT 1) r ON true WHERE f.family_id=$1 ORDER BY f.created_at LIMIT 1",[id]);
  if(!flow.rowCount)throw new Error("Fluxograma não encontrado.");
  await client.query("UPDATE flowcharts SET code=$2,name=$3,updated_at=now() WHERE id=$1",[flow.rows[0].id,code+"-FLX",flowName]);
  const revisionId=flow.rows[0].revision_id;
  await client.query("UPDATE stages SET sequence_no=sequence_no+10000 WHERE flowchart_revision_id=$1",[revisionId]);
  await client.query("UPDATE stages SET code='__EDIT__'||id::text WHERE flowchart_revision_id=$1",[revisionId]);
  for(let i=0;i<stages.length;i++){
   const s=stages[i], stageId=String(s.id??"").trim();
   if(stageId){await client.query("UPDATE stages SET code=$2,name=$3,sequence_no=$4,description=$5,standard_time_sec=$6,sector=$7,default_machine=$8 WHERE id=$1 AND flowchart_revision_id=$9",[stageId,String(s.code).trim(),String(s.name).trim(),i+1,String(s.description??"").trim()||null,(s.standard_time_sec ?? s.standardTimeSec) || null,String(s.sector??"").trim()||null,String(s.default_machine??"").trim()||null,revisionId]);}
   else {await client.query("INSERT INTO stages(flowchart_revision_id,code,name,sequence_no,description,standard_time_sec,sector,default_machine) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[revisionId,String(s.code).trim(),String(s.name).trim(),i+1,String(s.description??"").trim()||null,(s.standard_time_sec ?? s.standardTimeSec) || null,String(s.sector??"").trim()||null,String(s.default_machine??"").trim()||null]);}
  }
  await client.query("COMMIT");
  return NextResponse.json({family:family.rows[0],updated:true});
 } catch(e:unknown) {
  await client.query("ROLLBACK").catch(()=>undefined);
  const duplicate=typeof e==="object"&&e!==null&&"code" in e&&e.code==="23505";
  return NextResponse.json({error:duplicate?"Já existe um código de família ou operação duplicado.":e instanceof Error?e.message:"Falha ao atualizar família."},{status:400});
 } finally {client.release();}
}
