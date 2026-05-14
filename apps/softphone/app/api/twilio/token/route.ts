import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { createSoftphoneToken } from "@/lib/twilio/token";

export async function POST() {
  await requireUser();
  try {
    const env = getEnv();
    const identity = env.TWILIO_SOFTPHONE_IDENTITY;
    return NextResponse.json({
      identity,
      token: createSoftphoneToken(identity),
      conversationSid: env.TWILIO_CONVERSATION_SID,
      syncServiceSid: env.TWILIO_SYNC_SERVICE_SID,
      callLogMapName: env.TWILIO_SYNC_CALL_LOG_MAP_NAME,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create Twilio softphone token.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
