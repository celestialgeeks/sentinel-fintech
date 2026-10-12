"use client";

import { PlannedScreen } from "@/components/dashboard/screen";

/**
 * Insights is not built as its own view. `GET /api/v1/portal/insights` returns the
 * same snapshot the Overview already renders, so shipping a second copy of those
 * panels would look like more product than there is. What this screen is waiting
 * for is the tuning view: rule-by-rule precision and cost per signal.
 */
export default function InsightsPage() {
  return (
    <PlannedScreen
      title="Insights"
      note="The endpoint exists and returns the same snapshot the Overview renders — mix, risk distribution, rule leaderboards and provider health are all on that page today. What is missing is the tuning view built on top of it: precision per rule, and what each signal costs you."
    />
  );
}
