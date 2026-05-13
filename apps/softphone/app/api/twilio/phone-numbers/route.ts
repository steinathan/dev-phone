import { NextResponse } from "next/server";
import { getSql } from "@/lib/db/client";
import { requireUser } from "@/lib/auth/session";
import { getTwilioClient } from "@/lib/twilio/client";

export async function GET() {
  const user = await requireUser();
  const client = getTwilioClient();
  const numbers = await client.incomingPhoneNumbers.list({ limit: 50 });
  const sql = getSql();
  const saved = await sql<
    Array<{ phone_number: string; is_active: boolean }>
  >`SELECT phone_number, is_active FROM phone_numbers WHERE organization_id = ${user.organizationId}`;
  const savedByNumber = new Map(saved.map((item) => [item.phone_number, item.is_active]));

  return NextResponse.json({
    phoneNumbers: numbers.map((number) => ({
      sid: number.sid,
      phoneNumber: number.phoneNumber,
      friendlyName: number.friendlyName,
      isActive: savedByNumber.get(number.phoneNumber) ?? false,
    })),
  });
}
