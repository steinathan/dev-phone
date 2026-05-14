async function upsertCallStatus(context, callSid, data) {
  const client = context.getTwilioClient();
  const map = client.sync.v1.services(context.SYNC_SERVICE_SID).syncMaps(context.CALL_LOG_MAP_NAME);

  try {
    return await map.syncMapItems(callSid).update({ data });
  } catch {
    return map.syncMapItems.create({ key: callSid, data });
  }
}

exports.handler = async function syncCallHistory(context, event, callback) {
  try {
    await upsertCallStatus(context, event.CallSid, {
      sid: event.CallSid,
      status: event.CallStatus,
      duration: event.CallDuration,
      direction: event.CallDirection,
      from: event.From,
      to: event.To,
      timestamp: event.Timestamp,
    });
  } catch (error) {
    return callback(error);
  }

  return callback(null, {});
};
