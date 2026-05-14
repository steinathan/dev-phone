import twilio from "twilio";
import { requireEnv } from "@/lib/env";

const AccessToken = twilio.jwt.AccessToken;
const VoiceGrant = AccessToken.VoiceGrant;
const ChatGrant = AccessToken.ChatGrant;
const SyncGrant = AccessToken.SyncGrant;

export function createSoftphoneToken(identity: string) {
  const token = new AccessToken(
    requireEnv("TWILIO_ACCOUNT_SID"),
    requireEnv("TWILIO_API_KEY_SID"),
    requireEnv("TWILIO_API_KEY_SECRET"),
    { identity, ttl: 3600 },
  );

  token.addGrant(
    new VoiceGrant({
      outgoingApplicationSid: requireEnv("TWILIO_TWIML_APP_SID"),
      incomingAllow: true,
    }),
  );

  token.addGrant(
    new ChatGrant({
      serviceSid: requireEnv("TWILIO_CONVERSATION_SERVICE_SID"),
    }),
  );

  token.addGrant(
    new SyncGrant({
      serviceSid: requireEnv("TWILIO_SYNC_SERVICE_SID"),
    }),
  );

  return token.toJwt();
}
