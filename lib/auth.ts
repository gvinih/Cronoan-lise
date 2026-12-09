import { SignJWT, jwtVerify } from "jose";
const secret = process.env.AUTH_SECRET;
const key = secret ? new TextEncoder().encode(secret) : null;
export const SESSION_COOKIE = "crono_session";
export async function createSession(user: { id: string; email: string }) {
 if (!key) throw new Error("AUTH_SECRET não configurado.");
 return new SignJWT({ email:user.email }).setProtectedHeader({alg:"HS256"}).setSubject(user.id).setIssuedAt().setExpirationTime("7d").sign(key);
}
export async function verifySession(token:string) {
 if(!key)return null;
 try { const {payload}=await jwtVerify(token,key); if(!payload.sub||typeof payload.email!=="string")return null; return {id:payload.sub,email:payload.email}; } catch{return null;}
}
