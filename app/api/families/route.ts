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
 try { const b=await req.json(); const code=String(b.code??"").trim(); const name=String(b.name??"").trim(); const description=String(b.description??"").trim()||null; if(!code||!name)return NextResponse.json({error:"Código e nome são obrigatórios."},{status:400}); const {rows}=await pool.query("INSERT INTO families(code,name,description) VALUES($1,$2,$3) RETURNING id,code,name,description",[code,name,description]); return NextResponse.json(rows[0],{status:201}); }
 catch(e: unknown) { const duplicate=typeof e==="object"&&e!==null&&"code" in e&&e.code==="23505"; return NextResponse.json({error:duplicate?"Já existe uma família com esse código.":"Falha ao gravar registro."},{status:400}); }
}
