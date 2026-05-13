import { NextResponse } from "next/server";
import { getSql } from "@/lib/db/client";
import { publishRealtimeEvent } from "@/lib/realtime/bus";
import { inboundVoiceResponse } from "@/lib/twilio/webhooks";

export async function POST(request: Request) {
  const form = await request.formData();
  const from = String(form.get("From") || "");
  const to = String(form.get("To") || "");
  const sid = String(form.get("CallSid") || "");
  const sql = getSql();
  const [number] = await sql<Array<{ organization_id: string }>>`
    SELECT organization_id FROM phone_numbers WHERE phone_number = ${to} LIMIT 1
  `;

  if (number) {
    const [call] = await sql`
      INSERT INTO call_logs (organization_id, twilio_sid, direction, from_number, to_number, status)
      VALUES (${number.organization_id}, ${sid}, 'inbound', ${from}, ${to}, 'ringing')
      RETURNING *
    `;
    publishRealtimeEvent({ type: "call.updated", organizationId: number.organization_id, payload: call });
  }

  return new NextResponse(inboundVoiceResponse(), {
    headers: { "content-type": "text/xml" },
  });
}
