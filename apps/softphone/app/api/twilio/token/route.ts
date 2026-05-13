import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { createVoiceToken } from "@/lib/twilio/token";

export async function POST() {
  const user = await requireUser();
  return NextResponse.json({
    identity: "agent",
    token: createVoiceToken(`${user.organizationId}:${user.id}`),
  });
}
