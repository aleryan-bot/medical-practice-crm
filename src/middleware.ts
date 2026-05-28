import NextAuth from "next-auth";
import { authEdgeConfig } from "@/auth-edge";

const { auth } = NextAuth(authEdgeConfig);

const PUBLIC_PREFIXES = ["/login", "/invite/accept", "/api/auth"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
  if (isPublic) return;
  if (!req.auth?.user) {
    const url = new URL("/login", req.nextUrl.origin);
    return Response.redirect(url);
  }
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
