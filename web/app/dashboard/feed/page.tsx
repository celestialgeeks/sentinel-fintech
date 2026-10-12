"use client";

import { PlannedScreen } from "@/components/dashboard/screen";

/**
 * Live feed is not built. `GET /api/v1/portal/feed` is a real SSE endpoint and the
 * desk has no streaming client for it yet, so the nav item says so rather than
 * rendering a table that polls and calls itself live.
 */
export default function FeedPage() {
  return (
    <PlannedScreen
      title="Live feed"
      note="GET /api/v1/portal/feed streams decisions as they happen over server-sent events. The desk has no streaming client yet, so this screen would only be a polling table wearing a live label."
    />
  );
}
