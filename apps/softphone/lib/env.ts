import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url().optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_API_KEY_SID: z.string().optional(),
  TWILIO_API_KEY_SECRET: z.string().optional(),
  TWILIO_TWIML_APP_SID: z.string().optional(),
  TWILIO_SERVERLESS_SERVICE_SID: z.string().optional(),
  TWILIO_SERVERLESS_SERVICE_NAME: z.string().optional(),
  TWILIO_SERVERLESS_ENVIRONMENT_SID: z.string().optional(),
  TWILIO_SERVERLESS_BUILD_SID: z.string().optional(),
  TWILIO_SERVERLESS_DOMAIN: z.string().optional(),
  TWILIO_FUNCTIONS_HASH: z.string().optional(),
  TWILIO_FUNCTION_BASE_URL: z.string().url().optional(),
  TWILIO_VOICE_WEBHOOK_URL: z.string().url().optional(),
  TWILIO_VOICE_STATUS_CALLBACK_URL: z.string().url().optional(),
  TWILIO_SMS_WEBHOOK_URL: z.string().url().optional(),
  TWILIO_CONVERSATION_SERVICE_SID: z.string().optional(),
  TWILIO_CONVERSATION_SID: z.string().optional(),
  TWILIO_SYNC_SERVICE_SID: z.string().optional(),
  TWILIO_SYNC_CALL_LOG_MAP_NAME: z.string().default("CallLog"),
  TWILIO_SOFTPHONE_IDENTITY: z.string().default("agent"),
  WHITE_LABEL_NAME: z.string().default("SignalDesk"),
  WHITE_LABEL_LOGO_URL: z.string().optional(),
  WHITE_LABEL_PRIMARY_COLOR: z.string().default("222.2 47.4% 11.2%"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function getEnv(): AppEnv {
  return envSchema.parse(process.env);
}

export function requireEnv(name: keyof AppEnv): string {
  const value = getEnv()[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
