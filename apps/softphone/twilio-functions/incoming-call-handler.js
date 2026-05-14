exports.handler = function incomingCallHandler(context, event, callback) {
  const twiml = new Twilio.twiml.VoiceResponse();
  const dial = twiml.dial({ answerOnBridge: true });

  dial.client(context.SOFTPHONE_IDENTITY || "agent");

  return callback(null, twiml);
};
