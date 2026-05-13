import { NextResponse } from "next/server";
import { createSession, verifyPassword } from "@/lib/auth/session";
import { findUserForLogin } from "@/lib/auth/queries";

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") || "");
  const password = String(form.get("password") || "");
  const user = await findUserForLogin(email);

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.redirect(new URL("/login?error=invalid", request.url), 303);
  }

  await createSession(user.id);
  return NextResponse.redirect(new URL("/dashboard", request.url), 303);
}
