import { NextResponse } from "next/server";
import { Pool } from "pg";
export const runtime = "nodejs";
const url = process.env.DATABASE_URL;
const pool = url ? new Pool({ connectionString: url, ssl: url.includes("localhost") ? false : { rejectUnauthorized: false }, max: 5 }) : null;

export async function GET() {
 if (!pool) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 try { const {rows}=await pool.query("SELECT f.id,f.code,f.name,f.description,COUNT(p.id)::int AS parts_count FROM families f LEFT JOIN parts p ON p.family_id=f.id GROUP BY f.id ORDER BY f.name"); return NextResponse.json(rows); }
 catch { return NextResponse.json({error:"Consulta falhou. Confirme se database/schema.sql foi aplicado."},{status:500}); }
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
  const family=(await client.query("INSERT INTO families(code,name,description) VALUES($1,$2,$3) RETURNING id,code,name,description",[code,name,description])).rows[0];
  const flow=(await client.query("INSERT INTO flowcharts(family_id,code,name) VALUES($1,$2,$3) RETURNING id,code,name",[family.id,code+"-FLX",flowName])).rows[0];
  const revision=(await client.query("INSERT INTO flowchart_revisions(flowchart_id,revision_code,status) VALUES($1,'A','draft') RETURNING id,revision_code",[flow.id])).rows[0];
  for(let i=0;i<stages.length;i++){const s=stages[i];await client.query("INSERT INTO stages(flowchart_revision_id,code,name,sequence_no,description) VALUES($1,$2,$3,$4,$5)",[revision.id,String(s.code).trim(),String(s.name).trim(),i+1,String(s.description??"").trim()||null]);}
  await client.query("COMMIT");
  return NextResponse.json({...family,flowchart:flow,revision_id:revision.id}, {status:201});
 } catch(e: unknown) {
  await client.query("ROLLBACK").catch(()=>undefined);
  const duplicate=typeof e==="object"&&e!==null&&"code" in e&&e.code==="23505";
  return NextResponse.json({error:duplicate?"Já existe uma família, fluxo ou operação com esse código.":"Falha ao gravar família e fluxograma."},{status:400});
 } finally {client.release();}
}
