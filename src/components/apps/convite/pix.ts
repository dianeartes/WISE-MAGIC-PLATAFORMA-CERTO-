// Pix "copia e cola" payload (BR Code / EMV) builder, per Banco Central
// manual: static QR with a Pix key, optional suggested amount.

function field(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function cleanText(text: string, max: number): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .slice(0, max);
}

export function buildPixPayload(args: {
  key: string;
  name: string;
  city: string;
  amount?: string; // "25.00" format or ""
}): string {
  const key = args.key.trim();
  if (!key) return "";
  const merchantAccount = field("00", "br.gov.bcb.pix") + field("01", key);
  let payload = field("00", "01");
  payload += field("01", "11"); // static, reusable
  payload += field("26", merchantAccount);
  payload += field("52", "0000");
  payload += field("53", "986");
  const amount = (args.amount ?? "").replace(",", ".").trim();
  if (amount && !Number.isNaN(Number(amount)) && Number(amount) > 0) {
    payload += field("54", Number(amount).toFixed(2));
  }
  payload += field("58", "BR");
  payload += field("59", cleanText(args.name || "Presente", 25) || "Presente");
  payload += field("60", cleanText(args.city || "Brasil", 15) || "Brasil");
  payload += field("62", field("05", "***"));
  payload += "6304";
  return payload + crc16(payload);
}
