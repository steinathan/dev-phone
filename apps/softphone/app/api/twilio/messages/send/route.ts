import { NextResponse } from "next/server";
import { z } from "zod";
import { getSql } from "@/lib/db/client";
import { requireUser } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { getTwilioClient } from "@/lib/twilio/client";
import { publishRealtimeEvent } from "@/lib/realtime/bus";

const bodySchema = z.object({
  from: z.string().min(5),
  to: z.string().min(5),
  body: z.string().min(1).max(1600),
});

export async function POST(request: Request) {
  const user = await requireUser();
  const body = bodySchema.parse(await request.json());
  const client = getTwilioClient();
  const message = await client.messages.create({
    from: body.from,
    to: body.to,
    body: body.body,
  });
  const env = getEnv();

  if (env.TWILIO_CONVERSATION_SERVICE_SID && env.TWILIO_CONVERSATION_SID) {
    await client.conversations.v1
      .services(env.TWILIO_CONVERSATION_SERVICE_SID)
      .conversations(env.TWILIO_CONVERSATION_SID)
      .messages.create({
        author: env.TWILIO_SOFTPHONE_IDENTITY,
        body: body.body,
        attributes: JSON.stringify({
          direction: "outbound",
          from: body.from,
          to: body.to,
          messageSid: message.sid,
        }),
      });
  }

  const sql = getSql();
  const [row] = await sql`
    INSERT INTO messages (organization_id, twilio_sid, direction, from_number, to_number, body, status)
    VALUES (${user.organizationId}, ${message.sid}, 'outbound', ${body.from}, ${body.to}, ${body.body}, ${message.status})
    RETURNING *
  `;

  publishRealtimeEvent({ type: "message.created", organizationId: user.organizationId, payload: row });
  return NextResponse.json({ message: row });
}
