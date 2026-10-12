"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PortalHeader } from "@/components/dashboard/portal-header";
import { OrderDetailBody } from "@/components/dashboard/order-table";
import { PanelError, PanelSkeleton } from "@/components/dashboard/data-states";
import { portal } from "@/lib/api";
import type { OrderDetail } from "@/lib/types";
import { useResource } from "@/lib/hooks";

/**
 * One order, on its own route.
 *
 * The Overview's HOLD queue and the Orders table both deep-link here, which is
 * what makes an evidence pack shareable: `merchant-desk/orders/ord_00021` is a URL
 * you can paste into an email to a bank, and the person on the other end lands on
 * the same decision record rather than a screenshot.
 */
export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id ?? "";
  const { data, error, loading, reload } = useResource<OrderDetail | null>(
    () => portal.order(orderId),
    [orderId],
  );

  return (
    <div className="flex flex-col gap-6">
      <PortalHeader showWindow={false} />

      <Link
        href="/dashboard/orders"
        className="inline-flex w-fit items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-500 transition-colors hover:text-gold"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        All orders
      </Link>

      <div>
        <h2 className="font-serif text-2xl italic text-ink-50">Order {orderId}</h2>
        <p className="mt-1 text-sm text-ink-300">
          The decision, the signals behind it, and the pack Sentinel stored.
        </p>
      </div>

      {loading ? <PanelSkeleton lines={8} /> : null}
      {error ? <PanelError message={error} onRetry={reload} /> : null}
      {data ? (
        <div className="liquid-glass glass-card rounded-2xl px-6 py-2">
          <OrderDetailBody detail={data} />
        </div>
      ) : null}
    </div>
  );
}
