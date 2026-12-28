import Link from "next/link";
import { FlexPricesView } from "@/modules/tiktok-live/flex-prices-view.client";

export default function ShippingPricesPage() {
  return (
    <div>
      <Link href="/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, marginBottom: 12 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg> Volver al dashboard
      </Link>
      <div><FlexPricesView /></div>
    </div>
  );
}
