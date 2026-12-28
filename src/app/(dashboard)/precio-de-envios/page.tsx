import Link from "next/link";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { FlexPricesView } from "@/modules/tiktok-live/flex-prices-view.client";

export default function ShippingPricesPage() {
  return (
    <div>
      <Link href="/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, marginBottom: 12 }}>
        <ArrowLeftOutlined aria-hidden="true" /> Volver al dashboard
      </Link>
      <div><FlexPricesView /></div>
    </div>
  );
}
