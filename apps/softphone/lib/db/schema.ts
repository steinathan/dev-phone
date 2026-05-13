export type UserRole = "owner" | "admin" | "agent";
export type MessageDirection = "inbound" | "outbound";
export type CallDirection = "inbound" | "outbound";
export type CallStatus =
  | "queued"
  | "ringing"
  | "in-progress"
  | "completed"
  | "busy"
  | "failed"
  | "no-answer"
  | "canceled";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface User {
  id: string;
  organizationId: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface PhoneNumber {
  id: string;
  organizationId: string;
  twilioSid: string;
  phoneNumber: string;
  friendlyName: string | null;
  isActive: boolean;
}

export interface Contact {
  id: string;
  organizationId: string;
  name: string;
  phoneNumber: string;
  email: string | null;
  notes: string | null;
}

export interface Message {
  id: string;
  organizationId: string;
  contactId: string | null;
  twilioSid: string | null;
  direction: MessageDirection;
  fromNumber: string;
  toNumber: string;
  body: string;
  status: string;
  createdAt: string;
}

export interface CallLog {
  id: string;
  organizationId: string;
  contactId: string | null;
  twilioSid: string | null;
  direction: CallDirection;
  fromNumber: string;
  toNumber: string;
  status: CallStatus;
  durationSeconds: number | null;
  startedAt: string;
  endedAt: string | null;
}

export interface SoftphoneSettings {
  organizationId: string;
  ringtoneEnabled: boolean;
  ringtoneName: string;
  ringtoneVolume: number;
  defaultCallerId: string | null;
}

export interface BrandingSettings {
  organizationId: string;
  productName: string;
  logoUrl: string | null;
  primaryColor: string;
  supportUrl: string | null;
}
