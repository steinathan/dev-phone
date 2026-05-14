exports.handler = function outboundCallHandler(context, event, callback) {
  const twiml = new Twilio.twiml.VoiceResponse();

  if (!event.from || !event.to) {
    return callback("Missing required from/to parameters.", null);
  }

  const dial = twiml.dial({ callerId: event.from });
  dial.number(
    {
      statusCallback: `https://${context.DOMAIN_NAME}/sync-call-history`,
      statusCallbackEvent: "initiated ringing answered completed",
    },
    event.to,
  );

  return callback(null, twiml);
};
