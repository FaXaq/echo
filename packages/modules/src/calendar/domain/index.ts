import { z } from "zod";

export const eventTypeSchema = z.enum([
  "unavailability",
  "rehearsal",
  "concert",
  "meeting",
  "class",
]);
export type EventType = z.infer<typeof eventTypeSchema>;
export const EVENT_TYPES: EventType[] = eventTypeSchema.options;

export type EventColor = "blue" | "green" | "red" | "yellow" | "purple" | "orange";

export const EVENT_COLORS: EventColor[] = ["blue", "green", "red", "yellow", "purple", "orange"];

export type EventPlace = {
  name: string;
  address: string;
  lat: number;
  lng: number;
};

export const EVENTS_FOLDER_NAME = "Events";

export type CalendarEvent = {
  id: string;
  folderId: string;
  title: string;
  description: string | null;
  startDate: Date;
  endDate: Date;
  allDay: boolean;
  color: EventColor;
  type: EventType | null;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  createdAt: Date;
  createdBy: string | null;
  createdByName: string | null;
  updatedBy: string | null;
  place: EventPlace | null;
};

export function isValidEventRange(startDate: Date, endDate: Date): boolean {
  return endDate > startDate;
}

export function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

// The server doesn't know in which timezone a date was picked, hence the explicit one.
export function eventFolderName(event: { title: string; startDate: Date; timeZone: string }) {
  // The Swedish locale formats dates as YYYY-MM-DD, so folders sort chronologically by name.
  const date = event.startDate.toLocaleDateString("sv-SE", { timeZone: event.timeZone });
  return `${date} · ${event.title.trim() || "Untitled"}`;
}
