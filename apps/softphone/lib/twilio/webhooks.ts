import twilio from "twilio";
import { getEnv } from "@/lib/env";

export function inboundVoiceResponse() {
  const response = new twilio.twiml.VoiceResponse();
  response.dial({ answerOnBridge: true }).client(getEnv().TWILIO_SOFTPHONE_IDENTITY);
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

export function deployedWebhookUrls() {
  const env = getEnv();
  return {
    voiceUrl: env.TWILIO_VOICE_WEBHOOK_URL || absoluteWebhookUrl("/api/twilio/voice/inbound"),
    smsUrl: env.TWILIO_SMS_WEBHOOK_URL || absoluteWebhookUrl("/api/twilio/messages/inbound"),
    statusCallback: env.TWILIO_VOICE_STATUS_CALLBACK_URL || absoluteWebhookUrl("/api/twilio/voice/status"),
  };
}
