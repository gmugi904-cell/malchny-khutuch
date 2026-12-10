import { ymdInUlaanbaatar } from "./format.js";

export const COMPLAINT_FIELDS = [
  { key: "to", label: "Хэнд", placeholder: "Жишээ: сумын цагдаагийн хэлтэс" },
  { key: "date", label: "Огноо", placeholder: "2026.12.10" },
  { key: "name", label: "Өргөдөл гаргагчийн нэр", autocomplete: "name" },
  { key: "reg", label: "Регистрийн дугаар (заавал биш)" },
  { key: "address", label: "Хаяг (аймаг, сум, баг)", placeholder: "Аймаг, сум, баг" },
  { key: "phone", label: "Утас", inputmode: "tel", autocomplete: "tel" },
  { key: "when", label: "Хэзээ алга болсон", placeholder: "Өдөр, ойролцоо цаг" },
  { key: "where", label: "Хаана", placeholder: "Өвөлжөө, бэлчээр, хашаа" },
  { key: "animals", label: "Мал (төрөл, тоо, нас, зүс, хүйс)", multiline: true },
  { key: "marks", label: "Таних тэмдэг (тамга, им, ээмэг, чип)", multiline: true },
  { key: "witnesses", label: "Гэрч (нэр, утас)", multiline: true },
  { key: "request", label: "Хүсэлт", multiline: true },
  { key: "extra", label: "Нэмэлт тайлбар", multiline: true }
];

function blank(value) {
  const text = String(value ?? "").trim();
  return text || "..................";
}

export function buildComplaint(fields, now = new Date()) {
  const f = fields || {};
  const date = String(f.date ?? "").trim() || ymdInUlaanbaatar(now).replace(/-/g, ".");
  const request = String(f.request ?? "").trim() || "Малыг эрэн сурвалжлах, холбогдох шалгалт хийж, үр дүнгийн талаар мэдэгдэнэ үү.";
  return [
    "ӨРГӨДӨЛ / ГОМДОЛ",
    "",
    `Хэнд: ${blank(f.to)}`,
    `Огноо: ${date}`,
    "",
    "Өргөдөл гаргагч",
    `Нэр: ${blank(f.name)}`,
    `Регистрийн дугаар: ${blank(f.reg)}`,
    `Хаяг: ${blank(f.address)}`,
    `Утас: ${blank(f.phone)}`,
    "",
    "Миний мал хулгайлагдсан, эсхүл алга болсон тул шалгуулахаар хандаж байна.",
    "",
    `Хэзээ: ${blank(f.when)}`,
    `Хаана: ${blank(f.where)}`,
    `Мал: ${blank(f.animals)}`,
    `Таних тэмдэг (тамга, им, ээмэг, чип, гарал үүслийн гэрчилгээ): ${blank(f.marks)}`,
    `Гэрч: ${blank(f.witnesses)}`,
    "",
    "Хүсэлт",
    request,
    "",
    `Нэмэлт тайлбар: ${blank(f.extra)}`,
    "",
    "Өргөдөл гаргасан: ......................",
    "",
    "Энэ бол жишээ загвар. Албан ёсны маягт байгууллага дээр өөр байж болно. Хуулийг legalinfo.mn-ээс шалгана уу."
  ].join("\n");
}
