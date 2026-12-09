import { canDownload, formatCustomerName, numberLabel, type LiveOrder } from "./live-orders.model";

// Monochrome bitmap cropped from the approved original SAEL logo, not redrawn.
// 192 x 138 pixels, packed 1 bit per pixel, Flate compressed and ASCII hex encoded.
const logoHex = "78dab5d73b6edc301000d011082c9bc5aa75b1887284942e82e82a3e82cb5411111f244709831c2047888ea0208d0a42cccc501f7e86b08dac5548e25bfd861a8ab3dedf6c7120bb8596b713d0b200f4c10194f73340e60e1b7c70e6d4ec69fd98bac54627b869bc690507ed275dfa821799951f013e27ee70e39ae01d1f177c8601af457ecf7038ddbbf4a9211f0a1fc9ed80517c4c5dd1ca176ec9ff905f4bff5bbad15b2f896eeafe2ef1f525a25f24fffa4a3f65be3cef5a722dfb52f3f6c5ae3757467223baab7957b82abc4bbdb192dbd43d349c7535ef0b879a0fab43e2e6f031756a4dfd58386da621775bf576f387d847ee38c9c3c0a0011cfbc401973e73c0a20f92bbc3ef630fefed079d977b273976682bbaa1c082e367a68d5cad7e97b8a5c09ec8af898f14d8133d6fea130520f84c0108ee6887fd9c7bebf5e6fdeeb8a3835f92b8f87baea99d3966b2e876f353ea18d8223906f6a5151c03fbc4ae5377ecbe70dcbbb2abd451ce87fbd84f9de4f826837f4fdd82eaf87d668ea9fb4d724c5df6a6f4df9287942edd6dee535f38a56dd52173cfa9fe0a3715e7313fd67dc87cbc914f34f4443ff3dcdebfd0e71b7bf7df7ef9207bcb59213a8fe3dcbbb7f285670bea01fe4eec3ef36c51fa54f131f8501ccf3f3ee32aba6fcbbed79bbbd3b9b629dce9503a164efb46254e975e9a5052323491c35e5b98d83d3ea293dc74a13b73b71a1fbf5f1dc7d8c099a1a86e0c533395649173d53cac255fe473ece3e10bc03a4053c7fbc37bc96902dffc01737df319b4ddbedfb1d391abf7d3769d5064feacfc93f8e5df6cf9078127e787";
const PT_PER_MM = 72 / 25.4;

function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const k = r * 0.55228475;
  return [
    x+r, y, "m", x+w-r,y,"l", x+w-r+k,y,x+w,y+r-k,x+w,y+r,"c",
    x+w,y+h-r,"l",x+w,y+h-r+k,x+w-r+k,y+h,x+w-r,y+h,"c",
    x+r,y+h,"l",x+r-k,y+h,x,y+h-r+k,x,y+h-r,"c",
    x,y+r,"l",x,y+r-k,x+r-k,y,x+r,y,"c","h",
  ].join(" ");
}

type IconName = "person" | "whatsapp" | "address" | "neighborhood" | "postal" | "reference" | "box";
const iconPaths: Record<IconName, string> = {
  person: "3 0.5 m 4.1 0.5 4.9 1.3 4.9 2.3 c 4.9 3.3 4.1 4.1 3 4.1 c 1.9 4.1 1.1 3.3 1.1 2.3 c 1.1 1.3 1.9 0.5 3 0.5 c S 0.4 6 m 0.4 3.5 5.6 3.5 5.6 6 c 5.6 6.6 l 0.4 6.6 l h S",
  whatsapp: "1 5.6 m 0.4 4.7 0.2 3.2 0.9 1.7 c 2.2 -0.4 5.6 0.1 6.2 2.8 c 6.8 5.1 4.4 7.1 2 6.2 c 0.4 6.8 l h S 2 1.8 m 1.1 3.4 3.7 5.2 4.8 4.5 c S 2 1.8 m 2.8 1.5 l 3.1 2.6 l 2.5 3 l S 4.8 4.5 m 4.2 3.7 l 3.5 4 l S",
  address: "3 7 m 1.9 5.7 0.5 4.1 0.5 2.8 c 0.5 -0.2 5.5 -0.2 5.5 2.8 c 5.5 4.2 4.1 5.7 3 7 c h S 3 1.8 m 4.4 1.8 4.4 3.8 3 3.8 c 1.6 3.8 1.6 1.8 3 1.8 c S",
  neighborhood: "0.2 2 m 3 0.5 l 5.8 2 l 3 3.5 l h S 0.2 3.6 m 3 5.1 l 5.8 3.6 l S 0.2 5.1 m 3 6.6 l 5.8 5.1 l S",
  postal: "0.3 1.2 5.4 4.4 re S 0.4 1.3 m 3 3.7 l 5.6 1.3 l S 0.4 5.4 m 2.3 3.1 l S 5.6 5.4 m 3.7 3.1 l S",
  reference: "0.5 0.8 m 5.5 0.8 l 5.5 5.2 l 2.3 5.2 l 1 6.5 l 1 5.2 l 0.5 5.2 l h S 1.7 3 m 1.9 3 l S 2.9 3 m 3.1 3 l S 4.1 3 m 4.3 3 l S",
  box: "3 0.2 m 5.8 1.8 l 5.8 5.1 l 3 6.8 l 0.2 5.1 l 0.2 1.8 l h S 0.2 1.8 m 3 3.5 l 5.8 1.8 l S 3 3.5 m 3 6.8 l S 1.6 2.6 m 4.4 0.9 l S",
};

function encodeText(value: string): string {
  return Array.from(value.normalize("NFC"), char => {
    const code = char === "—" ? 151 : char === "–" ? 150 : char.charCodeAt(0);
    return (code >= 32 && code <= 255 ? code : 63).toString(16).padStart(2, "0");
  }).join("");
}

export function buildLabelPdf(order: LiveOrder): Uint8Array<ArrayBuffer> {
  if (!canDownload(order)) throw new Error("Completá los datos del destinatario.");
  const width = 100 * PT_PER_MM;
  const height = 150 * PT_PER_MM;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la etiqueta.");
  const ops: string[] = ["q", PT_PER_MM + " 0 0 -" + PT_PER_MM + " 0 " + height + " cm", "1 J 1 j"];
  const measure = (value: string, size: number, bold = false) => {
    ctx.font = (bold ? "bold " : "") + size + "px Helvetica, Arial, sans-serif";
    return ctx.measureText(value).width;
  };
  const text = (value: string, x: number, y: number, size: number, bold = false, gray = 0) =>
    ops.push(gray + " g BT /" + (bold ? "F2" : "F1") + " " + size + " Tf 1 0 0 -1 " + x + " " + y + " Tm <" + encodeText(value) + "> Tj ET");
  const line = (x1: number, y1: number, x2: number, y2: number, gray = 0.65, w = 0.17) =>
    ops.push(gray + " G " + w + " w " + x1 + " " + y1 + " m " + x2 + " " + y2 + " l S");
  const icon = (name: IconName, x: number, y: number, scale = 1) =>
    ops.push("q " + scale + " 0 0 " + scale + " " + x + " " + y + " cm 0 G 0.45 w " + iconPaths[name] + " Q");

  // Header, outer border and original logo.
  ops.push("0 G 0.45 w " + roundedRect(1.25, 1.4, 97.5, 147.2, 3.3) + " S");
  ops.push("q 23 0 0 -16.53 7 27.2 cm /Logo Do Q");
  line(33.7, 13.2, 33.7, 24.2, 0, 0.45);
  ops.push("0 g " + roundedRect(37, 14.7, 26.7, 7.7, 2) + " f");
  text("ENVÍO Nº", 39.8, 20.1, 4.15, true, 1);
  const number = numberLabel(order.id);
  const numberSize = Math.min(9.9, 29 / Math.max(1, measure(number, 1, true)));
  text(number, 66, 21.9, numberSize, true);
  line(4.6, 32.2, 95.4, 32.2, 0.43, 0.22);
  ops.push("0.91 g " + roundedRect(5.4, 38, 40.4, 7.6, 1.8) + " f");
  text("DESTINATARIO", 8.1, 43.5, 4.6, true);

  const address = [order.address, ...[order.locality, order.province].filter((part, index, list) =>
    part.trim() && list.findIndex(other => other.trim().toLocaleLowerCase("es-AR") === part.trim().toLocaleLowerCase("es-AR")) === index)].filter(Boolean).join(" · ");
  const fields: { icon: IconName; label: string; value: string; bold?: boolean }[] = [
    { icon: "person", label: "", value: formatCustomerName(order.customer_name), bold: true },
    { icon: "whatsapp", label: "WhatsApp: ", value: order.phone.trim() || "—", bold: true },
    { icon: "address", label: "Dirección: ", value: address || "—" },
    { icon: "neighborhood", label: "Barrio: ", value: order.neighborhood?.trim() || "—" },
    { icon: "postal", label: "Código Postal: ", value: order.postal_code.trim() || "—" },
    { icon: "reference", label: "Referencia: ", value: order.reference?.trim() || "—" },
  ];
  const left = 17.6;
  const maxWidth = 77.8;
  type Segment = { text: string; bold: boolean; x: number };
  function wrapField(field: typeof fields[number], size: number): Segment[][] {
    let currentLine: Segment[] = [];
    const lines: Segment[][] = [currentLine];
    const newLine = () => { currentLine = []; lines.push(currentLine); x = 0; };
    let x = 0;
    const append = (value: string, bold: boolean) => {
      for (const word of value.match(/\S+\s*|\s+/g) ?? []) {
        if (x && x + measure(word, size, bold) > maxWidth) { newLine(); }
        const chunks = measure(word, size, bold) > maxWidth ? Array.from(word) : [word];
        for (const chunk of chunks) {
          if (x && x + measure(chunk, size, bold) > maxWidth) { newLine(); }
          const value = x ? chunk : chunk.trimStart();
          if (!value) continue;
          currentLine.push({ text: value, bold, x });
          x += measure(value, size, bold);
        }
      }
    };
    append(field.label, true);
    append(field.value, Boolean(field.bold));
    return lines;
  }
  let layout: { icon: IconName; lines: Segment[][]; size: number; height: number }[] = [];
  let gap = 3.5;
  for (let step = 0; step <= 6; step++) {
    const factor = 1 - step * 0.075;
    gap = Math.max(1.4, 3.5 - step * 0.35);
    layout = fields.map((field, index) => {
      const size = (index === 0 ? 6.5 : 4.3) * factor;
      const lines = wrapField(field, size);
      return { icon: field.icon, lines, size, height: Math.max(6.6, lines.length * (size + 0.7)) };
    });
    if (layout.reduce((sum, entry) => sum + entry.height, 0) + gap * 5 <= 60) break;
  }
  if (layout.reduce((sum, entry) => sum + entry.height, 0) + gap * 5 > 60) throw new Error("Los datos son demasiado largos para una etiqueta. Acortá la dirección o referencia.");
  let y = 49.5;
  layout.forEach((entry, index) => {
    icon(entry.icon, 7.2, y + 0.4);
    entry.lines.forEach((segments, lineIndex) => {
      for (const segment of segments) text(segment.text, left + segment.x, y + entry.size + lineIndex * (entry.size + 0.7), entry.size, segment.bold);
    });
    y += entry.height;
    if (index < layout.length - 1) { line(left, y + gap / 2, 95.4, y + gap / 2, 0.75); y += gap; }
  });

  line(4.6, 111.2, 95.4, 111.2, 0.43, 0.22);
  ops.push("0.92 g " + roundedRect(4.2, 116.8, 91.6, 23.5, 2.5) + " f");
  icon("box", 10.2, 122.5, 2);
  line(26.9, 120.6, 26.9, 136.5, 0, 0.4);
  text("REMITENTE", 32.2, 123.6, 4.1, true);
  text("SAEL", 32.2, 131.3, 7.4, true);
  text("CABA, Argentina", 32.2, 136.3, 4.3);
  ops.push("Q");

  const stream = ops.join("\n");
  const logoStream = logoHex + ">";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + width.toFixed(5) + " " + height.toFixed(5) + "] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /XObject << /Logo 7 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    "<< /Type /XObject /Subtype /Image /Width 192 /Height 138 /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter [/ASCIIHexDecode /FlateDecode] /Length " + logoStream.length + " >>\nstream\n" + logoStream + "\nendstream",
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
  anchor.download = "SAEL-envio-" + numberLabel(order.id) + ".pdf";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
