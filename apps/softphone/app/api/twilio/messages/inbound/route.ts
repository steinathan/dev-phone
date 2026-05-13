import { NextResponse } from "next/server";
import { getSql } from "@/lib/db/client";
import { publishRealtimeEvent } from "@/lib/realtime/bus";

export async function POST(request: Request) {
  const form = await request.formData();
  const from = String(form.get("From") || "");
  const to = String(form.get("To") || "");
  const body = String(form.get("Body") || "");
  const sid = String(form.get("MessageSid") || "");
  const sql = getSql();
  const [number] = await sql<Array<{ organization_id: string }>>`
    SELECT organization_id FROM phone_numbers WHERE phone_number = ${to} LIMIT 1
  `;

  if (number) {
    const [message] = await sql`
      INSERT INTO messages (organization_id, twilio_sid, direction, from_number, to_number, body, status)
      VALUES (${number.organization_id}, ${sid}, 'inbound', ${from}, ${to}, ${body}, 'received')
      RETURNING *
    `;
    publishRealtimeEvent({ type: "message.created", organizationId: number.organization_id, payload: message });
  }

  return new NextResponse("<Response />", {
    headers: { "content-type": "text/xml" },
  });
}
