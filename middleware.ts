import { NextRequest,NextResponse } from "next/server";
import {SESSION_COOKIE,verifySession} from "./lib/auth";
export async function middleware(request:NextRequest){const token=request.cookies.get(SESSION_COOKIE)?.value;const session=token?await verifySession(token):null;const path=request.nextUrl.pathname;if(path.startsWith("/api/auth/"))return NextResponse.next();if(!session&&path.startsWith("/api/"))return NextResponse.json({error:"Autenticação necessária."},{status:401});if(!session&&path!=="/login")return NextResponse.redirect(new URL("/login",request.url));if(session&&path==="/login")return NextResponse.redirect(new URL("/",request.url));return NextResponse.next();}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico).*)"]};
