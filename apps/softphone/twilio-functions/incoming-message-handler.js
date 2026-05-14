exports.handler = async function incomingMessageHandler(context, event, callback) {
  const client = context.getTwilioClient();

  await client.conversations.v1
    .services(context.CONVERSATION_SERVICE_SID)
    .conversations(context.CONVERSATION_SID)
    .messages.create({
      author: event.From,
      body: event.Body || "",
      attributes: JSON.stringify({
        direction: "inbound",
        from: event.From,
        to: event.To,
        messageSid: event.MessageSid,
        fromCity: event.FromCity,
        fromCountry: event.FromCountry,
        numMedia: event.NumMedia,
      }),
    });

  const twiml = new Twilio.twiml.MessagingResponse();
  return callback(null, twiml);
};
