import twilio from "twilio";

type NgrokTunnel = {
  proto: string;
  public_url: string;
};

function required(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}. Add it to .env or export it before running this command.`);
  }
  return value;
}

function isPublicHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !["localhost", "127.0.0.1", "0.0.0.0"].includes(url.hostname);
  } catch {
    return false;
  }
}

async function getNgrokBaseUrl() {
  const apiUrl = process.env.NGROK_API_URL || "http://127.0.0.1:4040/api/tunnels";
  const attempts = Number(process.env.NGROK_DISCOVERY_ATTEMPTS || 30);
  const delayMs = Number(process.env.NGROK_DISCOVERY_DELAY_MS || 1000);
  let lastError = "";

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(apiUrl);
      if (!response.ok) {
        throw new Error(`ngrok API returned ${response.status}`);
      }

      const payload = (await response.json()) as { tunnels?: NgrokTunnel[] };
      const tunnel = payload.tunnels?.find((item) => item.proto === "https" && item.public_url.startsWith("https://"));
      if (tunnel) {
        return tunnel.public_url;
      }

      throw new Error(`No HTTPS tunnel found at ${apiUrl}.`);
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw new Error(lastError || "No HTTPS ngrok tunnel found.");
}

async function resolvePublicBaseUrl() {
  const configured = process.env.APP_BASE_URL;
  if (configured && isPublicHttpsUrl(configured)) {
    return configured;
  }

  try {
    const ngrokUrl = await getNgrokBaseUrl();
    console.log(`Using ngrok tunnel URL: ${ngrokUrl}`);
    return ngrokUrl;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      [
        "Twilio requires a public HTTPS URL for TwiML App VoiceUrl.",
        configured ? `Configured APP_BASE_URL is not public HTTPS: ${configured}` : "APP_BASE_URL is not set.",
        `Could not discover ngrok tunnel: ${reason}`,
        "Start the stack with ngrok using `just docker-up`, then run `just twilio-provision` again.",
        "If you use another tunnel provider, set APP_BASE_URL=https://your-public-url before provisioning.",
      ].join("\n"),
    );
  }
}

async function main() {
  const accountSid = required("TWILIO_ACCOUNT_SID");
  const authToken = required("TWILIO_AUTH_TOKEN");
  const appBaseUrl = await resolvePublicBaseUrl();
  const friendlyPrefix = process.env.TWILIO_PROVISION_NAME || "SignalDesk Softphone";
  const client = twilio(accountSid, authToken);
  const voiceUrl = new URL("/api/twilio/voice/outbound", appBaseUrl).toString();
  const existingTwimlAppSid = process.env.TWILIO_TWIML_APP_SID;
  const existingApiKeySid = process.env.TWILIO_API_KEY_SID;
  const existingApiKeySecret = process.env.TWILIO_API_KEY_SECRET;

  const applications = existingTwimlAppSid
    ? [await client.applications(existingTwimlAppSid).fetch()]
    : await client.applications.list({ friendlyName: friendlyPrefix, limit: 1 });
  const application =
    applications[0] ??
    (await client.applications.create({
      friendlyName: friendlyPrefix,
      voiceMethod: "POST",
      voiceUrl,
    }));

  await client.applications(application.sid).update({
    voiceMethod: "POST",
    voiceUrl,
  });

  const apiKey =
    existingApiKeySid && existingApiKeySecret
      ? { sid: existingApiKeySid, secret: existingApiKeySecret }
      : await client.newKeys.create({
          friendlyName: `${friendlyPrefix} ${new Date().toISOString()}`,
        });

  console.log("Twilio resources synced. Add or keep these values in your .env:");
  console.log("");
  console.log(`TWILIO_API_KEY_SID=${apiKey.sid}`);
  console.log(`TWILIO_API_KEY_SECRET=${apiKey.secret}`);
  console.log(`TWILIO_TWIML_APP_SID=${application.sid}`);
  console.log(`APP_BASE_URL=${appBaseUrl}`);
  console.log("");
  console.log(`TwiML App Voice URL: ${voiceUrl}`);
  console.log("");
  if (!existingApiKeySid || !existingApiKeySecret) {
    console.log("The API key secret is only shown once. Store it now.");
  } else {
    console.log("Existing API key was reused; only the TwiML App URL was updated.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
