"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Client as ConversationsClient, type Conversation, type Message as ConversationMessage } from "@twilio/conversations";
import { Call, Device } from "@twilio/voice-sdk";
import { Delete, MessageSquareText, Mic, MicOff, Phone, PhoneCall, PhoneIncoming, PhoneOff, Radio, Volume2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
      <audio ref={ringtoneRef} src="/ringtones/classic.mp3" preload="auto" loop />
      <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-background via-muted/40 to-background shadow-xl">
        <CardHeader className="bg-[radial-gradient(circle_at_top_left,hsl(var(--primary)/0.22),transparent_35%),linear-gradient(135deg,hsl(var(--foreground)),hsl(var(--primary)))] text-primary-foreground">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm text-primary-foreground/70">
                <Radio />
                White-label command line
              </div>
              <CardTitle className="text-3xl tracking-tight">Softphone</CardTitle>
              <CardDescription className="max-w-lg text-primary-foreground/70">
                Live browser calling, inbound ringing, and SMS from your operational Twilio number.
              </CardDescription>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Badge variant={deviceState === "ready" ? "secondary" : "outline"}>{deviceState}</Badge>
              <Badge variant={callState === "active" ? "secondary" : "outline"}>{callState}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_0.7fr]">
            <div className="flex flex-col gap-2">
              <Label htmlFor="caller-id">Operational number</Label>
              <Input
                id="caller-id"
                value={callerId}
                readOnly
                placeholder="Select a Twilio number"
              />
            </div>
            <div className="rounded-2xl border bg-card p-3">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Call timer</p>
              <p className="text-3xl font-semibold tabular-nums">
                {String(Math.floor(secondsActive / 60)).padStart(2, "0")}:{String(secondsActive % 60).padStart(2, "0")}
              </p>
            </div>
          </div>

          {callState === "incoming" && (
            <Alert>
              <PhoneIncoming />
              <AlertTitle>Incoming call</AlertTitle>
              <AlertDescription className="flex flex-col gap-3">
                <span>{activeCallLabel || "Unknown caller"} is ringing this browser.</span>
                <span className="flex gap-2">
                  <Button size="sm" onClick={acceptIncomingCall}>
                    Accept
                  </Button>
                  <Button size="sm" variant="destructive" onClick={rejectIncomingCall}>
                    Reject
                  </Button>
                </span>
              </AlertDescription>
            </Alert>
          )}

          <div className="rounded-[2rem] border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Input
                value={destination}
                onChange={(event) => setDestination(formatPhoneNumber(event.target.value))}
                placeholder="Enter destination number"
                className="h-14 text-center text-2xl font-semibold tracking-wide"
              />
              <Button variant="ghost" size="icon" onClick={() => setDestination((current) => current.slice(0, -1))}>
                <Delete />
              </Button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {dialKeys.map((digit) => (
                <Button
                  key={digit}
                  variant="outline"
                  className="h-16 rounded-2xl text-2xl"
                  onClick={() => appendDigit(digit)}
                >
                  {digit}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <Button
              className={cn("h-12", callState === "active" && "hidden")}
              disabled={!canCall}
              title={callBlockReason ?? "Start call"}
              onClick={startCall}
            >
              <PhoneCall />
              Call
            </Button>
            <Button variant="secondary" className="h-12" disabled={callState !== "active"} onClick={toggleMute}>
              {muted ? <MicOff /> : <Mic />}
              {muted ? "Unmute" : "Mute"}
            </Button>
            <Button variant="destructive" className="h-12" disabled={callState === "idle" || callState === "ready"} onClick={hangUp}>
              <PhoneOff />
              Hang up
            </Button>
          </div>
          {callBlockReason && callState !== "active" && (
            <p className="text-sm text-muted-foreground">{callBlockReason}</p>
          )}
          {voiceError && (
            <Alert variant="destructive">
              <PhoneOff />
              <AlertTitle>Voice is not ready</AlertTitle>
              <AlertDescription>{voiceError}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <OperationalNumberCard
          compact
          initialPhoneNumbers={initialPhoneNumbers}
          onActiveNumberChange={(phoneNumber) => {
            setCallerId(phoneNumber);
            setVoiceError(null);
          }}
        />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareText />
              Messages
            </CardTitle>
            <CardDescription>Inbound SMS arrives through Twilio Conversations without a tunnel.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Type SMS..." />
            <Button disabled={!callerId || !formattedDestination || !message} onClick={sendMessage}>
              Send SMS
            </Button>
            {messageError && <p className="text-sm text-destructive">{messageError}</p>}
            <Separator />
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No SMS messages yet.</p>
              ) : (
                messages.map((item) => (
                  <div
                    key={item.sid}
                    className={cn(
                      "rounded-2xl border px-3 py-2 text-sm",
                      item.direction === "outbound" ? "self-end bg-primary text-primary-foreground" : "self-start bg-muted",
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Volume2 />
              Live activity
            </CardTitle>
            <CardDescription>Voice, SMS, and webhook events for this browser session.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground">No events yet.</p>
            ) : (
              events.map((event) => (
                <div key={event} className="rounded-lg border bg-muted/50 px-3 py-2 text-sm">
                  {event}
                </div>
              ))
            )}
            <Separator />
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Phone />
              Keep this tab open to receive inbound calls.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
