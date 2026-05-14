"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Client as ConversationsClient, type Conversation, type Message as ConversationMessage } from "@twilio/conversations";
import { Call, Device } from "@twilio/voice-sdk";
import { Delete, MessageSquareText, Mic, MicOff, Phone, PhoneCall, PhoneIncoming, PhoneOff, Radio, Volume2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { OperationalNumberCard, type OperationalPhoneNumber } from "@/components/softphone/operational-number-card";
import { cn, formatPhoneNumber } from "@/lib/utils";

type CallState = "idle" | "ready" | "connecting" | "ringing" | "incoming" | "active" | "ended";
type DeviceState = "booting" | "offline" | "registering" | "ready" | "error";

type TokenResponse = {
  identity: string;
  token: string;
  conversationSid?: string;
};

type TimelineMessage = {
  sid: string;
  author: string;
  body: string;
  direction: "inbound" | "outbound";
  at: string;
};

const dialKeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
const dialKeyLabels: Record<string, string> = {
  "1": "",
  "2": "ABC",
  "3": "DEF",
  "4": "GHI",
  "5": "JKL",
  "6": "MNO",
  "7": "PQRS",
  "8": "TUV",
  "9": "WXYZ",
  "*": "",
  "0": "+",
  "#": "",
};

function readMessage(message: ConversationMessage): TimelineMessage {
  const attributes = typeof message.attributes === "object" && message.attributes !== null ? message.attributes : {};
  const direction = "direction" in attributes && attributes.direction === "outbound" ? "outbound" : "inbound";

  return {
    sid: message.sid,
    author: message.author || "unknown",
    body: message.body || "",
    direction,
    at: message.dateCreated?.toLocaleTimeString() || new Date().toLocaleTimeString(),
  };
}

export function SoftphoneClient({ initialPhoneNumbers }: { initialPhoneNumbers: OperationalPhoneNumber[] }) {
  const [destination, setDestination] = useState("");
  const [callerId, setCallerId] = useState(
    initialPhoneNumbers.find((phoneNumber) => phoneNumber.isActive)?.phoneNumber ?? "",
  );
  const [callState, setCallState] = useState<CallState>("idle");
  const [deviceState, setDeviceState] = useState<DeviceState>("booting");
  const [muted, setMuted] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<TimelineMessage[]>([]);
  const [events, setEvents] = useState<string[]>([]);
  const [activeCallLabel, setActiveCallLabel] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [secondsActive, setSecondsActive] = useState(0);
  const deviceRef = useRef<Device | null>(null);
  const activeCallRef = useRef<Call | null>(null);
  const incomingCallRef = useRef<Call | null>(null);
  const conversationRef = useRef<Conversation | null>(null);
  const ringtoneRef = useRef<HTMLAudioElement | null>(null);

  const formattedDestination = useMemo(() => formatPhoneNumber(destination), [destination]);
  const timerLabel = useMemo(
    () => `${String(Math.floor(secondsActive / 60)).padStart(2, "0")}:${String(secondsActive % 60).padStart(2, "0")}`,
    [secondsActive],
  );
  const callBlockReason = useMemo(() => {
    if (deviceState !== "ready") return "Voice is still registering. Wait until the device badge says ready.";
    if (!callerId) return "Select an operational Twilio number before calling.";
    if (!formattedDestination) return "Enter a destination phone number.";
    if (callState === "connecting" || callState === "active") return "A call is already in progress.";
    return null;
  }, [callState, callerId, deviceState, formattedDestination]);
  const canCall = !callBlockReason;

  const pushEvent = useCallback((label: string) => {
    setEvents((current) => [`${new Date().toLocaleTimeString()} - ${label}`, ...current].slice(0, 8));
  }, []);

  const attachCall = useCallback((call: Call, label: string) => {
    activeCallRef.current = call;
    setActiveCallLabel(label);

    call.on("ringing", () => {
      setCallState("ringing");
      pushEvent(`ringing ${label}`);
    });
    call.on("accept", () => {
      setCallState("active");
      setSecondsActive(0);
      ringtoneRef.current?.pause();
      pushEvent(`connected ${label}`);
    });
    call.on("connect", () => {
      setCallState("active");
      setSecondsActive(0);
      ringtoneRef.current?.pause();
      pushEvent(`connected ${label}`);
    });
    call.on("disconnect", () => {
      setCallState("ended");
      setMuted(false);
      activeCallRef.current = null;
      incomingCallRef.current = null;
      ringtoneRef.current?.pause();
      pushEvent(`ended ${label}`);
    });
    call.on("cancel", () => {
      setCallState("ended");
      incomingCallRef.current = null;
      ringtoneRef.current?.pause();
      pushEvent(`cancelled ${label}`);
    });
    call.on("reject", () => {
      setCallState("ended");
      incomingCallRef.current = null;
      ringtoneRef.current?.pause();
      pushEvent(`rejected ${label}`);
    });
    call.on("error", (error) => {
      setVoiceError(error.message);
      setCallState("ended");
      ringtoneRef.current?.pause();
      pushEvent(`call error ${label}`);
    });
  }, [pushEvent]);

  useEffect(() => {
    let disposed = false;
    let conversationsClient: ConversationsClient | null = null;

    async function bootSoftphone() {
      try {
        const response = await fetch("/api/twilio/token", { method: "POST" });
        if (!response.ok) {
          const data = (await response.json()) as { error?: string };
          throw new Error(data.error || "Could not create Twilio softphone token.");
        }

        const data = (await response.json()) as TokenResponse;
        if (disposed) return;

        const device = new Device(data.token, {
          appName: "white-label-softphone",
          appVersion: "0.1.0",
          closeProtection: true,
          codecPreferences: [Call.Codec.Opus, Call.Codec.PCMU],
        });

        deviceRef.current = device;
        device.on("registered", () => {
          setDeviceState("ready");
          setCallState("ready");
          pushEvent(`voice ready as ${data.identity}`);
        });
        device.on("unregistered", () => {
          setDeviceState("offline");
          pushEvent("voice offline");
        });
        device.on("error", (error) => {
          setDeviceState("error");
          setVoiceError(error.message);
          pushEvent("voice device error");
        });
        device.on("incoming", (call) => {
          const from = call.parameters.From || "incoming caller";
          incomingCallRef.current = call;
          attachCall(call, from);
          setCallState("incoming");
          ringtoneRef.current?.play().catch(() => undefined);
          pushEvent(`incoming call from ${from}`);
        });

        setDeviceState("registering");
        await device.register();

        if (data.conversationSid) {
          conversationsClient = new ConversationsClient(data.token);
          const conversation = await conversationsClient.getConversationBySid(data.conversationSid);
          if (disposed) return;
          conversationRef.current = conversation;
          const page = await conversation.getMessages(30);
          if (disposed) return;
          setMessages(page.items.map(readMessage).reverse());
          conversation.on("messageAdded", (newMessage) => {
            setMessages((current) => [readMessage(newMessage), ...current].slice(0, 30));
            pushEvent("message received");
          });
          pushEvent("messaging ready");
        }
      } catch (error) {
        if (disposed) return;
        setDeviceState("error");
        setVoiceError(error instanceof Error ? error.message : "Could not initialize Twilio media.");
      }
    }

    bootSoftphone();

    return () => {
      disposed = true;
      conversationRef.current?.removeAllListeners();
      conversationsClient?.shutdown();
      deviceRef.current?.destroy();
    };
  }, [attachCall, pushEvent]);

  useEffect(() => {
    if (callState !== "active") return;
    const timer = window.setInterval(() => setSecondsActive((current) => current + 1), 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  useEffect(() => {
    const source = new EventSource("/api/realtime");
    source.onmessage = (event) => {
      const parsed = JSON.parse(event.data) as { type: string };
      pushEvent(parsed.type);
    };
    return () => source.close();
  }, [pushEvent]);

  function appendDigit(digit: string) {
    if (callState === "active") {
      activeCallRef.current?.sendDigits(digit);
      pushEvent(`sent DTMF ${digit}`);
      return;
    }

    setDestination((current) => `${current}${digit}`);
  }

  async function startCall() {
    if (callBlockReason) {
      setVoiceError(callBlockReason);
      return;
    }
    if (!deviceRef.current) {
      setVoiceError("Voice device is not registered yet.");
      return;
    }
    setCallState("connecting");
    setVoiceError(null);
    try {
      const call = await deviceRef.current.connect({
        params: {
          to: formattedDestination,
          To: formattedDestination,
          from: callerId,
          From: callerId,
        },
      });
      attachCall(call, formattedDestination);
      pushEvent(`calling ${formattedDestination}`);
    } catch (error) {
      setVoiceError(error instanceof Error ? error.message : "Could not start call.");
      setCallState("ended");
    }
  }

  function acceptIncomingCall() {
    incomingCallRef.current?.accept();
    setCallState("active");
  }

  function rejectIncomingCall() {
    incomingCallRef.current?.reject();
    incomingCallRef.current = null;
    setCallState("ended");
    ringtoneRef.current?.pause();
  }

  function hangUp() {
    activeCallRef.current?.disconnect();
    deviceRef.current?.disconnectAll();
    incomingCallRef.current = null;
    setCallState("ended");
    setMuted(false);
    ringtoneRef.current?.pause();
  }

  function toggleMute() {
    const nextMuted = !muted;
    activeCallRef.current?.mute(nextMuted);
    setMuted(nextMuted);
  }

  async function sendMessage() {
    if (!callerId || !formattedDestination || !message) return;
    setMessageError(null);
    try {
      const response = await fetch("/api/twilio/messages/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ from: callerId, to: formattedDestination, body: message }),
      });
      if (!response.ok) {
        throw new Error("SMS failed to send.");
      }
      setMessage("");
      pushEvent(`sent SMS to ${formattedDestination}`);
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : "SMS failed to send.");
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(28rem,1fr)_22rem]">
      <audio ref={ringtoneRef} src="/ringtones/classic.mp3" preload="auto" loop />
      <section className="min-w-0 rounded-[2rem] border border-white/70 bg-white/72 p-3 shadow-[0_24px_80px_hsl(var(--foreground)/0.10)] backdrop-blur-xl">
        <div className="rounded-[1.65rem] bg-[linear-gradient(145deg,hsl(var(--foreground)),hsl(220_42%_17%))] p-4 text-primary-foreground shadow-inner md:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-primary-foreground/68">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5">
                  <Radio />
                  Operator console
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1.5">Browser voice and SMS</span>
              </div>
              <div>
                <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Softphone</h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-primary-foreground/68">
                  Place calls, answer inbound rings, and message from the selected Twilio operational number.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
              <Badge variant={deviceState === "ready" ? "secondary" : "outline"} className="rounded-full bg-white/12 text-primary-foreground">
                Device {deviceState}
              </Badge>
              <Badge variant={callState === "active" ? "secondary" : "outline"} className="rounded-full bg-white/12 text-primary-foreground">
                Call {callState}
              </Badge>
            </div>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.24em] text-primary-foreground/45">Operational number</p>
              <p className="mt-1 truncate text-lg font-semibold tabular-nums">{callerId || "Select a Twilio number"}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/8 px-5 py-3">
              <p className="text-xs uppercase tracking-[0.24em] text-primary-foreground/45">Timer</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{timerLabel}</p>
            </div>
          </div>

          {callState === "incoming" && (
            <div className="mt-4 overflow-hidden rounded-[1.5rem] border border-white/15 bg-[radial-gradient(circle_at_18%_18%,hsl(var(--accent)/0.30),transparent_18rem),linear-gradient(135deg,hsl(222_47%_15%/0.96),hsl(222_47%_10%/0.96))] p-4 text-primary-foreground shadow-[0_20px_70px_hsl(0_0%_0%/0.22)]">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="relative flex size-16 shrink-0 items-center justify-center">
                    <span className="absolute size-16 animate-ping rounded-full bg-accent/30" />
                    <span className="absolute size-12 rounded-full bg-accent/20" />
                    <span className="relative flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg">
                      <PhoneIncoming />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-foreground/55">Incoming call</p>
                    <p className="mt-1 truncate text-2xl font-semibold tracking-tight">{activeCallLabel || "Unknown caller"}</p>
                    <p className="mt-1 text-sm text-primary-foreground/68">Ringing this browser now</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                  <Button className="h-12 rounded-2xl px-5 font-semibold" onClick={acceptIncomingCall}>
                    <PhoneCall />
                    Accept
                  </Button>
                  <Button className="h-12 rounded-2xl px-5 font-semibold" variant="destructive" onClick={rejectIncomingCall}>
                    <PhoneOff />
                    Reject
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-5 rounded-[1.5rem] border border-white/12 bg-white p-4 text-foreground md:p-5">
            <div className="rounded-2xl border border-border/70 bg-background px-3 py-3">
              <p className="mb-1 text-center text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                {callState === "active" ? "DTMF keypad" : "Call composer"}
              </p>
              <div className="flex items-center gap-2">
              <Input
                value={destination}
                onChange={(event) => setDestination(formatPhoneNumber(event.target.value))}
                placeholder="Enter destination number"
                  className="h-14 border-0 bg-transparent text-center text-2xl font-semibold tracking-normal text-foreground shadow-none placeholder:text-muted-foreground/80 focus-visible:ring-0 md:text-3xl"
              />
                <Button variant="ghost" size="icon" className="rounded-full" aria-label="Delete digit" onClick={() => setDestination((current) => current.slice(0, -1))}>
                <Delete />
              </Button>
              </div>
            </div>

            <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2.5 md:gap-3">
              {dialKeys.map((digit) => (
                <Button
                  key={digit}
                  variant="outline"
                  className="h-16 rounded-2xl border-border/80 bg-card text-2xl font-semibold shadow-none transition hover:border-primary/40 hover:bg-secondary/55 active:scale-[0.98] md:h-[4.5rem]"
                  onClick={() => appendDigit(digit)}
                >
                  <span className="flex flex-col items-center leading-none">
                    <span>{digit}</span>
                    <span className="mt-1 h-3 text-[0.56rem] font-semibold tracking-[0.22em] text-muted-foreground">
                      {dialKeyLabels[digit]}
                    </span>
                  </span>
                </Button>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button
                className={cn("h-12 min-w-36 rounded-2xl text-base font-semibold shadow-none", callState === "active" && "hidden")}
                disabled={!canCall}
                title={callBlockReason ?? "Start call"}
                onClick={startCall}
              >
                <PhoneCall />
                Call
              </Button>
              <Button variant="secondary" size="icon" className="size-12 rounded-2xl shadow-none" title={muted ? "Unmute" : "Mute"} disabled={callState !== "active"} onClick={toggleMute}>
                {muted ? <MicOff /> : <Mic />}
              </Button>
              <Button variant="destructive" size="icon" className="size-12 rounded-2xl shadow-none" title="Hang up" disabled={callState === "idle" || callState === "ready"} onClick={hangUp}>
                <PhoneOff />
              </Button>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-sm text-primary-foreground/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{activeCallLabel || formattedDestination || "No active destination"}</span>
              <span className="font-medium text-primary-foreground">{callState === "active" ? `Connected ${timerLabel}` : callState}</span>
            </div>
          </div>
          {callBlockReason && callState !== "active" && (
            <p className="mt-3 text-sm text-primary-foreground/62">{callBlockReason}</p>
          )}
          {voiceError && (
            <Alert variant="destructive" className="mt-4">
              <PhoneOff />
              <AlertTitle>Voice is not ready</AlertTitle>
              <AlertDescription>{voiceError}</AlertDescription>
            </Alert>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-4">
        <OperationalNumberCard
          compact
          initialPhoneNumbers={initialPhoneNumbers}
          onActiveNumberChange={(phoneNumber) => {
            setCallerId(phoneNumber);
            setVoiceError(null);
          }}
        />

        <section className="rounded-[1.5rem] border border-white/70 bg-card/78 p-4 shadow-sm backdrop-blur">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
                <MessageSquareText />
                Messages
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Inbound SMS syncs through Twilio Conversations.</p>
            </div>
            <Badge variant="secondary" className="rounded-full">{messages.length}</Badge>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            <div className="rounded-2xl border bg-background/70 p-2">
              <Textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Type SMS..."
                className="min-h-24 border-0 bg-transparent shadow-none focus-visible:ring-0"
              />
            </div>
            <Button className="rounded-full" disabled={!callerId || !formattedDestination || !message} onClick={sendMessage}>
              Send SMS
            </Button>
            {messageError && <p className="text-sm text-destructive">{messageError}</p>}
            <Separator />
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <div className="rounded-2xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">No SMS messages yet.</div>
              ) : (
                messages.map((item) => (
                  <div
                    key={item.sid}
                    className={cn(
                      "max-w-[88%] rounded-3xl px-4 py-2 text-sm shadow-sm",
                      item.direction === "outbound" ? "self-end bg-primary text-primary-foreground" : "self-start bg-muted text-foreground",
                    )}
                  >
                    <p>{item.body}</p>
                    <p className="mt-1 text-xs opacity-70">
                      {item.author} · {item.at}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="rounded-[1.5rem] border border-white/70 bg-card/78 p-4 shadow-sm backdrop-blur">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <Volume2 />
              Live activity
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Voice, SMS, and webhook events for this browser session.</p>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {events.length === 0 ? (
              <p className="rounded-2xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">No events yet.</p>
            ) : (
              events.map((event) => (
                <div key={event} className="relative rounded-2xl bg-muted/45 px-4 py-2 pl-6 text-sm before:absolute before:left-3 before:top-4 before:size-1.5 before:rounded-full before:bg-primary">
                  {event}
                </div>
              ))
            )}
            <Separator />
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Phone />
              Keep this tab open to receive inbound calls.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
