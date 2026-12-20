"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

function excludeInvitation<T extends { url: string }>(event: T): T | null {
  return event.url.includes("/register/invitation") ? null : event;
}

export function SiteTelemetry() {
  return <><Analytics beforeSend={excludeInvitation} /><SpeedInsights beforeSend={excludeInvitation} /></>;
}
