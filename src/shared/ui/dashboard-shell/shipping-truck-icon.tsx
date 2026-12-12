/** Icono compartido de acceso a Envíos, sin dependencias cliente. */
export function ShippingTruckIcon({ size = 21 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 5h12v12H3zM15 9h4l3 4v4h-7M3 17h2m4 0h8m4 0h1" />
    <circle cx="7" cy="18" r="2" fill="white" /><circle cx="19" cy="18" r="2" fill="white" />
  </svg>;
}
