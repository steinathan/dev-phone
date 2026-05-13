export type RealtimeEvent =
  | { type: "message.created"; organizationId: string; payload: unknown }
  | { type: "call.updated"; organizationId: string; payload: unknown }
  | { type: "phone-number.updated"; organizationId: string; payload: unknown };

type Listener = (event: RealtimeEvent) => void;

declare global {
  var softphoneRealtimeListeners: Set<Listener> | undefined;
}

function getListeners() {
  if (!globalThis.softphoneRealtimeListeners) {
    globalThis.softphoneRealtimeListeners = new Set();
  }
  return globalThis.softphoneRealtimeListeners;
}

export function publishRealtimeEvent(event: RealtimeEvent) {
  for (const listener of getListeners()) {
    listener(event);
  }
}

export function subscribeRealtimeEvents(listener: Listener) {
  getListeners().add(listener);
  return () => getListeners().delete(listener);
}
