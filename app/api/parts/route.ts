import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime = "nodejs";

export async function GET(req: Request) {
 if (!db) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 const familyId=new URL(req.url).searchParams.get("familyId");
 if(!familyId)return NextResponse.json({error:"Informe a família."},{status:400});
 try {
  const {rows}=await db.query("SELECT id,code,name,variant FROM parts WHERE family_id=$1 AND is_active=true ORDER BY code",[familyId]);
  return NextResponse.json(rows);
 } catch { return NextResponse.json({error:"Não foi possível carregar as peças."},{status:500}); }
}
export async function POST(req: Request) {
 if (!db) return NextResponse.json({error:"Configure DATABASE_URL no ambiente do servidor."},{status:503});
 try {
  const b=await req.json(), familyId=String(b.familyId??"").trim(), code=String(b.code??"").trim(), name=String(b.name??"").trim(), variant=String(b.variant??"").trim()||null;
  if(!familyId||!code||!name)return NextResponse.json({error:"Família, código e nome da peça são obrigatórios."},{status:400});
  const {rows}=await db.query("INSERT INTO parts(family_id,code,name,variant) VALUES($1,$2,$3,$4) RETURNING id,code,name,variant",[familyId,code,name,variant]);
  return NextResponse.json(rows[0],{status:201});
 } catch(e:unknown) {
  const duplicate=typeof e==="object"&&e!==null&&"code" in e&&e.code==="23505";
  return NextResponse.json({error:duplicate?"Já existe uma peça com esse código nesta família.":"Não foi possível cadastrar a peça."},{status:400});
 }
}
