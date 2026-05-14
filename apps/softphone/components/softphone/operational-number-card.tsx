"use client";

import { RefreshCw, Router, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type OperationalPhoneNumber = {
  sid: string;
  phoneNumber: string;
  friendlyName: string | null;
  isActive: boolean;
};

export function OperationalNumberCard({
  initialPhoneNumbers,
  compact = false,
  onActiveNumberChange,
}: {
  initialPhoneNumbers: OperationalPhoneNumber[];
  compact?: boolean;
  onActiveNumberChange?: (phoneNumber: string) => void;
}) {
  const [phoneNumbers, setPhoneNumbers] = useState(initialPhoneNumbers);
  const [loading, setLoading] = useState(false);
  const [selectingSid, setSelectingSid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const autoSelectedRef = useRef(false);
  const activeNumber = phoneNumbers.find((number) => number.isActive) ?? null;

  useEffect(() => {
    if (activeNumber) onActiveNumberChange?.(activeNumber.phoneNumber);
  }, [activeNumber, onActiveNumberChange]);

  const selectNumber = useCallback(async (phoneNumber: OperationalPhoneNumber) => {
    setSelectingSid(phoneNumber.sid);
    setError(null);
    try {
      const response = await fetch("/api/twilio/phone-numbers/select", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(phoneNumber),
      });
      if (!response.ok) throw new Error(await response.text());
      setPhoneNumbers((current) =>
        current.map((item) => ({
          ...item,
          isActive: item.sid === phoneNumber.sid,
        })),
      );
      onActiveNumberChange?.(phoneNumber.phoneNumber);
    } catch (selectError) {
      setError(selectError instanceof Error ? selectError.message : "Could not select phone number.");
    } finally {
      setSelectingSid(null);
    }
  }, [onActiveNumberChange]);

  const refreshNumbers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/twilio/phone-numbers");
      if (!response.ok) throw new Error(await response.text());
      const data = (await response.json()) as { phoneNumbers: OperationalPhoneNumber[] };
      setPhoneNumbers(data.phoneNumbers);
      const nextActiveNumber = data.phoneNumbers.find((number) => number.isActive) ?? null;
      const shouldAutoSelectOnlyNumber = !nextActiveNumber && data.phoneNumbers.length === 1 && !autoSelectedRef.current;
      if (shouldAutoSelectOnlyNumber) {
        autoSelectedRef.current = true;
        await selectNumber(data.phoneNumbers[0]);
      }
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Could not load Twilio phone numbers.");
    } finally {
      setLoading(false);
    }
  }, [selectNumber]);

  useEffect(() => {
    if (phoneNumbers.length === 0) {
      refreshNumbers();
    }
  }, [phoneNumbers.length, refreshNumbers]);

  return (
    <Card className="overflow-hidden rounded-[1.5rem] border-white/70 bg-card/78 shadow-sm backdrop-blur">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Router />
              Operational phone
            </CardTitle>
            <CardDescription className="mt-1">Caller ID, inbound voice, and SMS identity.</CardDescription>
          </div>
          <Button variant="outline" size="icon" className="rounded-full" title="Refresh phone numbers" onClick={refreshNumbers} disabled={loading}>
            <RefreshCw />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {activeNumber ? (
          <div className="rounded-2xl border border-border/60 bg-[linear-gradient(135deg,hsl(var(--secondary)/0.84),hsl(var(--background)/0.88))] p-4 shadow-inner">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xl font-semibold tracking-tight tabular-nums">{activeNumber.phoneNumber}</p>
                <p className="text-sm text-muted-foreground">{activeNumber.friendlyName || "Active Twilio number"}</p>
              </div>
              <Badge variant="secondary" className="rounded-full">
                <ShieldCheck />
                Active
              </Badge>
            </div>
          </div>
        ) : (
          <Alert>
            <AlertTitle>No operational number selected</AlertTitle>
            <AlertDescription>Choose one Twilio number below to configure voice/SMS webhooks.</AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertTitle>Phone number error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loading && <p className="text-sm text-muted-foreground">Loading Twilio phone numbers...</p>}

        {(!compact || !activeNumber) && (
          <div className="flex flex-col gap-2">
            {phoneNumbers.map((phoneNumber) => (
              <div key={phoneNumber.sid} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/62 p-3">
                <div className="min-w-0">
                  <p className="font-medium">{phoneNumber.phoneNumber}</p>
                  <p className="truncate text-xs text-muted-foreground">{phoneNumber.friendlyName || phoneNumber.sid}</p>
                </div>
                <Button
                  variant={phoneNumber.isActive ? "secondary" : "outline"}
                  size="sm"
                  className="rounded-full"
                  disabled={phoneNumber.isActive || selectingSid === phoneNumber.sid}
                  onClick={() => selectNumber(phoneNumber)}
                >
                  {phoneNumber.isActive ? "Selected" : "Use number"}
                </Button>
              </div>
            ))}
            {phoneNumbers.length === 0 && (
              <p className="text-sm text-muted-foreground">No Twilio phone numbers were returned for this account.</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
