import { NextResponse } from "next/server";
import { z } from "zod";
import { getSql } from "@/lib/db/client";
import { requireUser } from "@/lib/auth/session";
import { getTwilioClient } from "@/lib/twilio/client";
import { absoluteWebhookUrl } from "@/lib/twilio/webhooks";
import { publishRealtimeEvent } from "@/lib/realtime/bus";

const bodySchema = z.object({
  sid: z.string(),
  phoneNumber: z.string(),
  friendlyName: z.string().nullish(),
});

export async function POST(request: Request) {
  const user = await requireUser();
  const body = bodySchema.parse(await request.json());
  const client = getTwilioClient();

  await client.incomingPhoneNumbers(body.sid).update({
    voiceUrl: absoluteWebhookUrl("/api/twilio/voice/inbound"),
    smsUrl: absoluteWebhookUrl("/api/twilio/messages/inbound"),
    statusCallback: absoluteWebhookUrl("/api/twilio/voice/status"),
  });

  const sql = getSql();
  await sql`UPDATE phone_numbers SET is_active = false WHERE organization_id = ${user.organizationId}`;
  const [phoneNumber] = await sql`
    INSERT INTO phone_numbers (organization_id, twilio_sid, phone_number, friendly_name, is_active)
    VALUES (${user.organizationId}, ${body.sid}, ${body.phoneNumber}, ${body.friendlyName ?? null}, true)
    ON CONFLICT (organization_id, phone_number) DO UPDATE SET
      twilio_sid = EXCLUDED.twilio_sid,
      friendly_name = EXCLUDED.friendly_name,
      is_active = true
    RETURNING *
  `;

  await sql`
    UPDATE softphone_settings
    SET default_caller_id = ${body.phoneNumber}
    WHERE organization_id = ${user.organizationId}
  `;

  publishRealtimeEvent({
    type: "phone-number.updated",
    organizationId: user.organizationId,
    payload: phoneNumber,
  });

  return NextResponse.json({ phoneNumber });
}
