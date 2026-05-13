"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Delete, Mic, MicOff, Phone, PhoneCall, PhoneOff, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatPhoneNumber } from "@/lib/utils";

type CallState = "idle" | "connecting" | "ringing" | "active" | "ended";

const dialKeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

export function SoftphoneClient() {
  const [destination, setDestination] = useState("");
  const [callerId, setCallerId] = useState("");
  const [callState, setCallState] = useState<CallState>("idle");
  const [muted, setMuted] = useState(false);
  const [message, setMessage] = useState("");
  const [events, setEvents] = useState<string[]>([]);
  const ringtoneRef = useRef<HTMLAudioElement | null>(null);

  const formattedDestination = useMemo(() => formatPhoneNumber(destination), [destination]);

  useEffect(() => {
    const source = new EventSource("/api/realtime");
    source.onmessage = (event) => {
      const parsed = JSON.parse(event.data) as { type: string };
      setEvents((current) => [`${new Date().toLocaleTimeString()} - ${parsed.type}`, ...current].slice(0, 6));
      if (parsed.type === "call.updated") {
        ringtoneRef.current?.play().catch(() => undefined);
      }
    };
    return () => source.close();
  }, []);

  function appendDigit(digit: string) {
    setDestination((current) => `${current}${digit}`);
  }

  async function startCall() {
    setCallState("connecting");
    try {
      await fetch("/api/twilio/token", { method: "POST" });
      setCallState("active");
    } catch {
      setCallState("ended");
    }
  }

  async function sendMessage() {
    if (!callerId || !formattedDestination || !message) return;
    await fetch("/api/twilio/messages/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ from: callerId, to: formattedDestination, body: message }),
    });
    setMessage("");
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
      <audio ref={ringtoneRef} src="/ringtones/classic.mp3" preload="auto" />
      <Card className="overflow-hidden">
        <CardHeader className="bg-primary text-primary-foreground">
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-2xl">Softphone</CardTitle>
              <CardDescription className="text-primary-foreground/70">
                Browser calling with Twilio Voice tokens and webhook-backed call logs.
              </CardDescription>
            </div>
            <Badge variant={callState === "active" ? "secondary" : "outline"}>{callState}</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 p-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="caller-id">Caller ID</Label>
            <Input
              id="caller-id"
              value={callerId}
              onChange={(event) => setCallerId(formatPhoneNumber(event.target.value))}
              placeholder="+14155550100"
            />
          </div>
          <div className="rounded-2xl border bg-background p-4">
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
              disabled={!formattedDestination || callState === "connecting"}
              onClick={startCall}
            >
              <PhoneCall />
              Call
            </Button>
            <Button
              variant="secondary"
              className="h-12"
              disabled={callState !== "active"}
              onClick={() => setMuted((current) => !current)}
            >
              {muted ? <MicOff /> : <Mic />}
              {muted ? "Unmute" : "Mute"}
            </Button>
            <Button
              variant="destructive"
              className="h-12"
              disabled={callState === "idle"}
              onClick={() => setCallState("ended")}
            >
              <PhoneOff />
              Hang up
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Quick message</CardTitle>
            <CardDescription>Send an SMS through the selected Twilio number.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Type SMS..." />
            <Button disabled={!callerId || !formattedDestination || !message} onClick={sendMessage}>
              Send SMS
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Volume2 />
              Realtime events
            </CardTitle>
            <CardDescription>Server-sent events from Twilio webhooks and app actions.</CardDescription>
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
              Full Voice SDK media wiring is isolated behind `/api/twilio/token`.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
