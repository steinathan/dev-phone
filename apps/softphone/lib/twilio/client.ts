import twilio from "twilio";
import { requireEnv } from "@/lib/env";

export function getTwilioClient() {
  return twilio(requireEnv("TWILIO_ACCOUNT_SID"), requireEnv("TWILIO_AUTH_TOKEN"));
}

export function validateTwilioRequest(url: string, params: Record<string, string>, signature: string | null) {
  if (!signature) return false;
  return twilio.validateRequest(requireEnv("TWILIO_AUTH_TOKEN"), signature, url, params);
}
