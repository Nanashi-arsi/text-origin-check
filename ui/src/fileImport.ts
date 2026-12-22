export async function readTextFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".text")) {
    return file.text();
  }
  if (name.endsWith(".docx")) {
    return readDocx(await file.arrayBuffer());
  }
  if (name.endsWith(".pdf")) {
    return readPdf(new Uint8Array(await file.arrayBuffer()));
  }
  throw new Error("unsupported-format");
}

async function inflate(
  data: Uint8Array,
  format: "deflate" | "deflate-raw",
): Promise<Uint8Array> {
  const stream = new DecompressionStream(format);
  const copy = new Uint8Array(data);
  const response = new Response(
    new Response(copy).body!.pipeThrough(stream),
  );
  return new Uint8Array(await response.arrayBuffer());
}

async function readDocx(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new Error("invalid-docx");
  }
  const entryCount = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  let documentEntry: {
    method: number;
    compressedSize: number;
    localOffset: number;
  } | null = null;
  const decoder = new TextDecoder("utf-8");
  for (let n = 0; n < entryCount; n++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      break;
    }
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLength),
    );
    if (name === "word/document.xml") {
      documentEntry = { method, compressedSize, localOffset };
      break;
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (!documentEntry) {
    throw new Error("invalid-docx");
  }
  const local = documentEntry.localOffset;
  const localNameLength = view.getUint16(local + 26, true);
  const localExtraLength = view.getUint16(local + 28, true);
  const dataStart = local + 30 + localNameLength + localExtraLength;
  const compressed = bytes.subarray(
    dataStart,
    dataStart + documentEntry.compressedSize,
  );
  const xmlBytes =
    documentEntry.method === 0
      ? compressed
      : await inflate(compressed, "deflate-raw");
  return docxXmlToText(decoder.decode(xmlBytes));
}

function docxXmlToText(xml: string): string {
  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    const paragraphs: string[] = [];
    const nodes = doc.getElementsByTagName("*");
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.localName !== "p") {
        continue;
      }
      let text = "";
      const descendants = node.getElementsByTagName("*");
      for (let j = 0; j < descendants.length; j++) {
        const child = descendants[j];
        if (child.localName === "t") {
          text += child.textContent ?? "";
        } else if (child.localName === "tab") {
          text += " ";
        } else if (child.localName === "br" || child.localName === "cr") {
          text += "\n";
        }
      }
      paragraphs.push(text);
    }
    if (paragraphs.length > 0) {
      return paragraphs.join("\n\n");
    }
  }
  const parts: string[] = [];
  const pattern = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(xml)) !== null) {
    parts.push(decodeXmlEntities(match[1]));
  }
  return parts.join(" ");
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10)),
    )
    .replace(/&amp;/g, "&");
}

function latin1(bytes: Uint8Array): string {
  let result = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    result += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return result;
}

async function readPdf(bytes: Uint8Array): Promise<string> {
  const source = latin1(bytes);
  const pieces: string[] = [];
  const streamPattern = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = streamPattern.exec(source)) !== null) {
    const start = match.index + match[0].length;
    const end = source.indexOf("endstream", start);
    if (end < 0) {
      break;
    }
    streamPattern.lastIndex = end + 9;
    let data = bytes.subarray(start, end);
    while (
      data.length > 0 &&
      (data[data.length - 1] === 10 || data[data.length - 1] === 13)
    ) {
      data = data.subarray(0, data.length - 1);
    }
    let decoded: string;
    try {
      decoded = latin1(await inflate(data, "deflate"));
    } catch {
      try {
        decoded = latin1(await inflate(data, "deflate-raw"));
      } catch {
        decoded = latin1(data);
      }
    }
    const text = pdfContentToText(decoded);
    if (text.trim()) {
      pieces.push(text);
    }
  }
  const result = pieces.join("\n").replace(/[ \t]{2,}/g, " ").trim();
  if (!result) {
    throw new Error("pdf-no-text");
  }
  return result;
}

function pdfContentToText(content: string): string {
  const pieces: string[] = [];
  const pattern =
    /\(((?:\\.|[^()\\])*)\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*Tj|\[([^\]]*)\]\s*TJ/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    if (match[1] !== undefined) {
      pieces.push(unescapePdfString(match[1]));
    } else if (match[2] !== undefined) {
      pieces.push(decodePdfHex(match[2]));
    } else if (match[3] !== undefined) {
      const inner: string[] = [];
      const stringPattern = /\(((?:\\.|[^()\\])*)\)/g;
      let innerMatch: RegExpExecArray | null;
      while ((innerMatch = stringPattern.exec(match[3])) !== null) {
        inner.push(unescapePdfString(innerMatch[1]));
      }
      pieces.push(inner.join(""));
    }
  }
  return pieces.join(" ").replace(/[ \t]{2,}/g, " ").trim();
}

function unescapePdfString(text: string): string {
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== "\\" || i + 1 >= text.length) {
      result += ch;
      continue;
    }
    const next = text[++i];
    switch (next) {
      case "n":
        result += "\n";
        break;
      case "r":
        result += "\r";
        break;
      case "t":
        result += "\t";
        break;
      case "b":
        result += "\b";
        break;
      case "f":
        result += "\f";
        break;
      case "(":
      case ")":
      case "\\":
        result += next;
        break;
      case "\n":
        break;
      case "\r":
        if (text[i + 1] === "\n") {
          i++;
        }
        break;
      default:
        if (next >= "0" && next <= "7") {
          let digits = next;
          while (digits.length < 3 && i + 1 < text.length) {
            const candidate = text[i + 1];
            if (candidate < "0" || candidate > "7") {
              break;
            }
            digits += candidate;
            i++;
          }
          result += String.fromCharCode(parseInt(digits, 8));
        } else {
          result += next;
        }
        break;
    }
  }
  return result;
}

function decodePdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  const padded = clean.length % 2 === 0 ? clean : `${clean}0`;
  const bytes = new Uint8Array(padded.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(padded.slice(i * 2, i * 2 + 2), 16);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    let result = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      result += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return result;
  }
  return latin1(bytes);
}
