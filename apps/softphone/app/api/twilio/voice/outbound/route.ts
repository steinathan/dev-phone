import { NextResponse } from "next/server";
import { outboundVoiceResponse } from "@/lib/twilio/webhooks";

export async function POST(request: Request) {
  const form = await request.formData();
  const to = String(form.get("to") || form.get("To") || "");
  const from = String(form.get("from") || form.get("From") || "");

  return new NextResponse(outboundVoiceResponse(to, from), {
    headers: { "content-type": "text/xml" },
  });
}
