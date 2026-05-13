import twilio from "twilio";
import { requireEnv } from "@/lib/env";

const AccessToken = twilio.jwt.AccessToken;
const VoiceGrant = AccessToken.VoiceGrant;

export function createVoiceToken(identity: string) {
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

  return token.toJwt();
}
