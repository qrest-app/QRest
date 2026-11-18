/**
 * Files the mock API returns instead of the real PNG and PDF (US-ADMIN-04) and
 * the request photo. They look like a QR code but are NOT readable codes: each
 * says MOCK, so a printed test sheet cannot end up in a room.
 */

function seededBits(seed: string, count: number): boolean[] {
  let state = 0;
  for (const char of seed) state = (state * 31 + char.charCodeAt(0)) % 2147483647;
  const bits: boolean[] = [];
  for (let i = 0; i < count; i++) {
    state = (state * 1103515245 + 12345) % 2147483648;
    bits.push(state / 2147483648 > 0.5);
  }
  return bits;
}

const GRID = 25;

/** Modules of a QR-like pattern: three finder squares and seeded noise. */
function pattern(seed: string): boolean[][] {
  const bits = seededBits(seed, GRID * GRID);
  const finder = (x: number, y: number) => {
    for (const [fx, fy] of [[0, 0], [GRID - 7, 0], [0, GRID - 7]]) {
      const dx = x - fx;
      const dy = y - fy;
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) {
        const ring = Math.min(dx, dy, 6 - dx, 6 - dy);
        return ring !== 1;
      }
      if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) return false;
    }
    return null;
  };
  return Array.from({ length: GRID }, (_, y) =>
    Array.from({ length: GRID }, (_, x) => finder(x, y) ?? bits[y * GRID + x]),
  );
}

export function mockPng(label: string, kind: 'qr' | 'photo', seed = label): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 720;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (kind === 'qr') {
    const size = 20;
    const left = (canvas.width - GRID * size) / 2;
    context.fillStyle = '#111827';
    pattern(seed).forEach((row, y) =>
      row.forEach((on, x) => on && context.fillRect(left + x * size, 50 + y * size, size, size)),
    );
  } else {
    const gradient = context.createLinearGradient(0, 0, 600, 560);
    gradient.addColorStop(0, '#cbd5e1');
    gradient.addColorStop(1, '#64748b');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 600, 560);
  }
  context.fillStyle = '#111827';
  context.textAlign = 'center';
  context.font = 'bold 44px system-ui, sans-serif';
  context.fillText(label, 300, 620);
  context.font = '24px system-ui, sans-serif';
  context.fillStyle = '#b91c1c';
  context.fillText(kind === 'qr' ? 'MOCK — not a working code' : 'MOCK photo', 300, 670);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? new Blob()), 'image/png'));
}

/** A small valid PDF: one A4 page per room with the pattern and the room number as text. */
export function mockPdf(rooms: string[]): Blob {
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };
  const catalog = add('');
  const pages = add('');
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pageIds: number[] = [];
  for (const room of rooms) {
    const size = 12;
    const left = (595 - GRID * size) / 2;
    const top = 760;
    let drawing = '0 0 0 rg\n';
    pattern(`Room ${room}`).forEach((row, y) =>
      row.forEach((on, x) => {
        if (on) drawing += `${left + x * size} ${top - (y + 1) * size} ${size} ${size} re f\n`;
      }),
    );
    const safe = room.replace(/[()\\]/g, '');
    drawing += `BT /F1 40 Tf ${595 / 2 - 20 * (5 + safe.length) * 0.55} 380 Td (Room ${safe}) Tj ET\n`;
    drawing += 'BT /F1 14 Tf 200 340 Td (Scan to request service) Tj ET\n';
    drawing += '0.7 0.1 0.1 rg BT /F1 14 Tf 185 310 Td (MOCK - not a working code) Tj ET\n';
    const content = add(`<< /Length ${drawing.length} >>\nstream\n${drawing}endstream`);
    pageIds.push(
      add(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R >>`),
    );
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pages} 0 R >>`;
  objects[pages - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}
