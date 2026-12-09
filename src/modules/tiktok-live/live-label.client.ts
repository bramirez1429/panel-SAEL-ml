import { canDownload, numberLabel, shippingOptions, type LiveOrder } from "./live-orders.model";

// PDF vectorial, en puntos de impresión (72 pt = 25,4 mm), sin dependencias nuevas.
export function buildLabelPdf(order: LiveOrder): Uint8Array<ArrayBuffer> {
  if (!canDownload(order)) throw new Error("Completá los datos del destinatario.");
  const width = 100 * 72 / 25.4;
  const height = 150 * 72 / 25.4;
  const margin = 16;
  const ops: string[] = [];
  const clean = (s: string) => s.replace(/[–—]/g, "-").replace(/[^\x20-\x7e\xa0-\xff]/g, " ");
  const hex = (s: string) => Array.from(clean(s), c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  const text = (s: string, y: number, size: number, bold = false) =>
    ops.push("BT /" + (bold ? "F2" : "F1") + " " + size + " Tf " + margin + " " + y + " Td <" + hex(s) + "> Tj ET");
  const line = (y: number) => ops.push("0.8 w " + margin + " " + y + " m " + (width - margin) + " " + y + " l S");
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la etiqueta.");
  let y = height - 44;
  function block(value: string, size: number, bold = false) {
    ctx!.font = (bold ? "bold " : "") + size + "px Helvetica, Arial, sans-serif";
    const max = width - 2 * margin - 8;
    let row = "";
    const emit = () => { if (row) { text(row, y, size, bold); y -= size + 5; row = ""; } };
    for (const word of clean(value).trim().split(/\s+/)) {
      if (row && ctx!.measureText(row + " " + word).width > max) emit();
      if (ctx!.measureText(word).width <= max) {
        row += (row ? " " : "") + word;
      } else {
        for (const ch of word) {
          if (ctx!.measureText(row + ch).width > max) emit();
          row += ch;
        }
      }
    }
    emit();
  }
  text("SAEL", y, 32, true); y -= 15; line(y); y -= 26;
  block("PEDIDO #" + numberLabel(order.id), 17, true);
  block(shippingOptions.find(option => option.value === order.shipping_method)?.label ?? "", 12, true);
  line(y + 5); y -= 15;
  block("DESTINATARIO", 10, true);
  block(order.customer_name, 16, true);
  if (order.phone.trim()) block("Tel: " + order.phone, 12);
  if (order.address) block(order.address, 12);
  if (order.locality || order.province) block([order.locality, order.province].filter(Boolean).join(" - "), 12);
  if (order.postal_code) block("CP: " + order.postal_code, 12, true);
  if (y < 89) throw new Error("Los datos exceden el espacio de la etiqueta. Acortá el domicilio.");
  line(80); text("REMITENTE", 65, 10, true); text("SAEL TENDENCIA", 45, 15, true); text("CABA, Argentina", 28, 11);
  const stream = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + width.toFixed(5) + " " + height.toFixed(5) + "] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
  });
  const xref = pdf.length;
  pdf += "xref\n0 " + offsets.length + "\n0000000000 65535 f \n" +
    offsets.slice(1).map(offset => String(offset).padStart(10, "0") + " 00000 n \n").join("") +
    "trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
  return new TextEncoder().encode(pdf);
}

export function downloadLabel(order: LiveOrder) {
  const url = URL.createObjectURL(new Blob([buildLabelPdf(order)], { type: "application/pdf" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "SAEL-pedido-" + numberLabel(order.id) + ".pdf";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
