import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TwilioServerlessApiClient } from "@twilio-labs/serverless-api";
import twilio from "twilio";

type ServerlessDeployResult = {
  serviceSid: string;
  environmentSid: string;
  buildSid: string;
  domain: string;
};

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(scriptDir, "../../..");
const envPath = path.join(repoRoot, ".env");
const functionRoot = path.join(appRoot, "twilio-functions");
const callLogMapName = "CallLog";
const functionFiles = [
  "outbound-call-handler.js",
  "incoming-call-handler.js",
  "incoming-message-handler.js",
  "sync-call-history.js",
];

function parseEnvFile(source: string) {
  const values = new Map<string, string>();
  for (const line of source.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = line.indexOf("=");
    if (index === -1) continue;
    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();
    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }
  return values;
}

function loadRootEnv() {
  if (!fs.existsSync(envPath)) return;
  const values = parseEnvFile(fs.readFileSync(envPath, "utf8"));
  for (const [key, value] of values) {
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function serializeEnvValue(value: string) {
  return /\s/.test(value) ? JSON.stringify(value) : value;
}

function upsertRootEnv(updates: Record<string, string>) {
  const source = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const lines = source.split(/\r?\n/);
  const seen = new Set<string>();
  let changed = false;

  const nextLines = lines.map((line) => {
    const index = line.indexOf("=");
    if (index === -1 || line.trim().startsWith("#")) return line;
    const key = line.slice(0, index).trim();
    if (!(key in updates)) return line;
    seen.add(key);
    const nextLine = `${key}=${serializeEnvValue(updates[key])}`;
    if (line !== nextLine) changed = true;
    return nextLine;
  });

  for (const [key, value] of Object.entries(updates)) {
    if (!seen.has(key)) {
      nextLines.push(`${key}=${serializeEnvValue(value)}`);
      changed = true;
    }
  }

  const nextSource = nextLines.join("\n").replace(/\n{3,}/g, "\n\n");
  if (changed) {
    fs.writeFileSync(envPath, nextSource.endsWith("\n") ? nextSource : `${nextSource}\n`);
  }

  return changed;
}

function required(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}. Add it to .env or export it before running this command.`);
  }
  return value;
}

function mask(value: string) {
  if (value.length <= 8) return "********";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function getFunctionsHash() {
  const hash = crypto.createHash("sha256");
  for (const file of functionFiles) {
    hash.update(file);
    hash.update(fs.readFileSync(path.join(functionRoot, file)));
  }
  return hash.digest("hex");
}

function toTwilioUniqueName(value: string) {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "signaldesk-softphone";
}

async function getApiKey(client: twilio.Twilio, friendlyName: string) {
  const existingSid = process.env.TWILIO_API_KEY_SID;
  const existingSecret = process.env.TWILIO_API_KEY_SECRET;

  if (existingSid && existingSecret) {
    return { sid: existingSid, secret: existingSecret };
  }

  const key = await client.newKeys.create({
    friendlyName: `${friendlyName} ${new Date().toISOString()}`,
  });

  return { sid: key.sid, secret: key.secret };
}

async function getConversation(client: twilio.Twilio, friendlyName: string, identity: string) {
  if (process.env.TWILIO_CONVERSATION_SERVICE_SID && process.env.TWILIO_CONVERSATION_SID) {
    return {
      serviceSid: process.env.TWILIO_CONVERSATION_SERVICE_SID,
      conversationSid: process.env.TWILIO_CONVERSATION_SID,
    };
  }

  const service =
    (await client.conversations.v1.services.list({ limit: 50 })).find((item) => item.friendlyName === friendlyName) ??
    (await client.conversations.v1.services.create({ friendlyName }));
  const serviceContext = client.conversations.v1.services(service.sid);
  const conversation =
    (await serviceContext.conversations.list({ limit: 50 })).find((item) => item.friendlyName === friendlyName) ??
    (await serviceContext.conversations.create({ friendlyName }));

  const participants = await serviceContext.conversations(conversation.sid).participants.list({ limit: 50 });
  if (!participants.some((participant) => participant.identity === identity)) {
    await serviceContext.conversations(conversation.sid).participants.create({ identity });
  }

  return { serviceSid: service.sid, conversationSid: conversation.sid };
}

async function getSyncService(client: twilio.Twilio, friendlyName: string) {
  if (process.env.TWILIO_SYNC_SERVICE_SID) {
    return { serviceSid: process.env.TWILIO_SYNC_SERVICE_SID };
  }

  const service =
    (await client.sync.v1.services.list({ limit: 50 })).find((item) => item.friendlyName === friendlyName) ??
    (await client.sync.v1.services.create({ friendlyName }));
  const maps = await client.sync.v1.services(service.sid).syncMaps.list({ limit: 50 });
  if (!maps.some((map) => map.uniqueName === callLogMapName)) {
    await client.sync.v1.services(service.sid).syncMaps.create({ uniqueName: callLogMapName });
  }

  return { serviceSid: service.sid };
}

async function deployFunctions(params: {
  accountSid: string;
  authToken: string;
  friendlyName: string;
  serviceName: string;
  syncServiceSid: string;
  conversationServiceSid: string;
  conversationSid: string;
  identity: string;
}) {
  const config = {
    username: params.accountSid,
    password: params.authToken,
    serviceName: params.serviceName,
    overrideExistingService: true,
    functionsEnv: "dev",
    pkgJson: {
      dependencies: {
        twilio: "^5.4.0",
      },
    },
    env: {
      SYNC_SERVICE_SID: params.syncServiceSid,
      CONVERSATION_SERVICE_SID: params.conversationServiceSid,
      CONVERSATION_SID: params.conversationSid,
      CALL_LOG_MAP_NAME: callLogMapName,
      SOFTPHONE_IDENTITY: params.identity,
    },
    functions: [
      {
        name: "Outbound Call Handler",
        path: "/outbound-call-handler",
        access: "protected" as const,
        content: fs.readFileSync(path.join(functionRoot, "outbound-call-handler.js")),
      },
      {
        name: "Incoming Call Handler",
        path: "/incoming-call-handler",
        access: "protected" as const,
        content: fs.readFileSync(path.join(functionRoot, "incoming-call-handler.js")),
      },
      {
        name: "Incoming Message Handler",
        path: "/incoming-message-handler",
        access: "protected" as const,
        content: fs.readFileSync(path.join(functionRoot, "incoming-message-handler.js")),
      },
      {
        name: "Sync Call History",
        path: "/sync-call-history",
        access: "protected" as const,
        content: fs.readFileSync(path.join(functionRoot, "sync-call-history.js")),
      },
    ],
    assets: [],
  };

  const serverlessClient = new TwilioServerlessApiClient(config);
  serverlessClient.on("status-update", (event: { message?: string; status?: string }) => {
    if (event.message && !event.message.includes("Current status: building")) {
      console.log(`serverless: ${event.message}`);
    }
  });

  return serverlessClient.deployProject(config) as Promise<ServerlessDeployResult>;
}

async function syncFunctions(params: {
  accountSid: string;
  authToken: string;
  friendlyName: string;
  serviceName: string;
  syncServiceSid: string;
  conversationServiceSid: string;
  conversationSid: string;
  identity: string;
  functionsHash: string;
}) {
  const existingBaseUrl = process.env.TWILIO_FUNCTION_BASE_URL;
  const existingDomain = process.env.TWILIO_SERVERLESS_DOMAIN;
  const existingServiceSid = process.env.TWILIO_SERVERLESS_SERVICE_SID;
  const existingEnvironmentSid = process.env.TWILIO_SERVERLESS_ENVIRONMENT_SID;
  const hashMatches = process.env.TWILIO_FUNCTIONS_HASH === params.functionsHash;
  const shouldForceDeploy = process.env.TWILIO_FORCE_SERVERLESS_DEPLOY === "true";

  if (existingBaseUrl && existingDomain && existingServiceSid && existingEnvironmentSid && hashMatches && !shouldForceDeploy) {
    console.log("serverless: existing deployment is current");
    return {
      serviceSid: existingServiceSid,
      environmentSid: existingEnvironmentSid,
      buildSid: process.env.TWILIO_SERVERLESS_BUILD_SID || "",
      domain: existingDomain,
    };
  }

  return deployFunctions(params);
}

async function getTwimlApp(client: twilio.Twilio, friendlyName: string, voiceUrl: string) {
  const existingSid = process.env.TWILIO_TWIML_APP_SID;
  const application = existingSid
    ? await client.applications(existingSid).fetch()
    : ((await client.applications.list({ friendlyName, limit: 1 }))[0] ??
      (await client.applications.create({ friendlyName })));

  await client.applications(application.sid).update({
    voiceMethod: "POST",
    voiceUrl,
  });

  return application;
}

async function main() {
  loadRootEnv();
  const accountSid = required("TWILIO_ACCOUNT_SID");
  const authToken = required("TWILIO_AUTH_TOKEN");
  const friendlyName = process.env.TWILIO_PROVISION_NAME || "SignalDesk Softphone";
  const serverlessServiceName = toTwilioUniqueName(friendlyName);
  const identity = process.env.TWILIO_SOFTPHONE_IDENTITY || "agent";
  const functionsHash = getFunctionsHash();
  const client = twilio(accountSid, authToken);

  const apiKey = await getApiKey(client, friendlyName);
  const conversation = await getConversation(client, friendlyName, identity);
  const sync = await getSyncService(client, friendlyName);
  const deployment = await syncFunctions({
    accountSid,
    authToken,
    friendlyName,
    serviceName: serverlessServiceName,
    syncServiceSid: sync.serviceSid,
    conversationServiceSid: conversation.serviceSid,
    conversationSid: conversation.conversationSid,
    identity,
    functionsHash,
  });
  const functionBaseUrl = `https://${deployment.domain}`;
  const voiceUrl = `${functionBaseUrl}/outbound-call-handler`;
  const inboundVoiceUrl = `${functionBaseUrl}/incoming-call-handler`;
  const smsUrl = `${functionBaseUrl}/incoming-message-handler`;
  const statusCallback = `${functionBaseUrl}/sync-call-history`;
  const twimlApp = await getTwimlApp(client, friendlyName, voiceUrl);

  const envChanged = upsertRootEnv({
    TWILIO_API_KEY_SID: apiKey.sid,
    TWILIO_API_KEY_SECRET: apiKey.secret,
    TWILIO_TWIML_APP_SID: twimlApp.sid,
    TWILIO_SERVERLESS_SERVICE_SID: deployment.serviceSid,
    TWILIO_SERVERLESS_ENVIRONMENT_SID: deployment.environmentSid,
    TWILIO_SERVERLESS_BUILD_SID: deployment.buildSid,
    TWILIO_SERVERLESS_DOMAIN: deployment.domain,
    TWILIO_SERVERLESS_SERVICE_NAME: serverlessServiceName,
    TWILIO_FUNCTIONS_HASH: functionsHash,
    TWILIO_FUNCTION_BASE_URL: functionBaseUrl,
    TWILIO_VOICE_WEBHOOK_URL: inboundVoiceUrl,
    TWILIO_VOICE_STATUS_CALLBACK_URL: statusCallback,
    TWILIO_SMS_WEBHOOK_URL: smsUrl,
    TWILIO_CONVERSATION_SERVICE_SID: conversation.serviceSid,
    TWILIO_CONVERSATION_SID: conversation.conversationSid,
    TWILIO_SYNC_SERVICE_SID: sync.serviceSid,
    TWILIO_SYNC_CALL_LOG_MAP_NAME: callLogMapName,
    TWILIO_SOFTPHONE_IDENTITY: identity,
  });

  console.log("Twilio resources synced. Values persisted to .env:");
  console.log(`TWILIO_API_KEY_SID=${mask(apiKey.sid)}`);
  console.log(`TWILIO_API_KEY_SECRET=${mask(apiKey.secret)}`);
  console.log(`TWILIO_TWIML_APP_SID=${twimlApp.sid}`);
  console.log(`TWILIO_FUNCTION_BASE_URL=${functionBaseUrl}`);
  console.log(`TWILIO_CONVERSATION_SID=${conversation.conversationSid}`);
  console.log(`TWILIO_SYNC_SERVICE_SID=${sync.serviceSid}`);
  console.log("");
  console.log(`TwiML App Voice URL: ${voiceUrl}`);
  console.log(`Phone voice webhook URL: ${inboundVoiceUrl}`);
  console.log(`Phone SMS webhook URL: ${smsUrl}`);
  console.log(`Phone status callback URL: ${statusCallback}`);
  console.log(`ENV_CHANGED=${envChanged ? "true" : "false"}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
