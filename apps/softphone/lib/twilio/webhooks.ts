import twilio from "twilio";
import { getEnv } from "@/lib/env";

export function inboundVoiceResponse() {
  const response = new twilio.twiml.VoiceResponse();
  response.dial().client("agent");
  return response.toString();
}

export function outboundVoiceResponse(to: string, from?: string) {
  const response = new twilio.twiml.VoiceResponse();
  const dial = response.dial({ callerId: from });
  dial.number(to);
  return response.toString();
}

export function absoluteWebhookUrl(path: string) {
  return new URL(path, getEnv().APP_BASE_URL).toString();
}
