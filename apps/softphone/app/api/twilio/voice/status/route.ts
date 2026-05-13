import { NextResponse } from "next/server";
import { getSql } from "@/lib/db/client";
import { publishRealtimeEvent } from "@/lib/realtime/bus";

export async function POST(request: Request) {
  const form = await request.formData();
  const sid = String(form.get("CallSid") || "");
  const status = String(form.get("CallStatus") || "in-progress");
  const duration = Number(form.get("CallDuration") || 0) || null;
  const sql = getSql();
  const [call] = await sql<Array<{ organization_id: string }>>`
    UPDATE call_logs
    SET status = ${status},
      duration_seconds = COALESCE(${duration}, duration_seconds),
      ended_at = CASE WHEN ${status} IN ('completed', 'busy', 'failed', 'no-answer', 'canceled') THEN now() ELSE ended_at END
    WHERE twilio_sid = ${sid}
    RETURNING *
  `;

  if (call) {
    publishRealtimeEvent({ type: "call.updated", organizationId: call.organization_id, payload: call });
  }

  return NextResponse.json({ ok: true });
}
