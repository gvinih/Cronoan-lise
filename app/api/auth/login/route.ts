import {NextResponse} from "next/server";
import bcrypt from "bcryptjs";
import {db} from "@/lib/db";
import {createSession,SESSION_COOKIE} from "@/lib/auth";
export const runtime="nodejs";
export async function POST(request:Request){if(!db)return NextResponse.json({error:"Banco não configurado. Defina DATABASE_URL."},{status:503});try{const b=await request.json();const email=String(b.email??"").trim().toLowerCase();const password=String(b.password??"");const {rows}=await db.query("SELECT id,email,password_hash FROM app_users WHERE email=$1 LIMIT 1",[email]);if(!rows[0]||!(await bcrypt.compare(password,rows[0].password_hash)))return NextResponse.json({error:"E-mail ou senha incorretos."},{status:401});const token=await createSession({id:rows[0].id,email:rows[0].email});const response=NextResponse.json({user:{id:rows[0].id,email:rows[0].email}});response.cookies.set(SESSION_COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:604800});return response;}catch{return NextResponse.json({error:"Falha ao autenticar. Confira a configuração do banco."},{status:500});}}
