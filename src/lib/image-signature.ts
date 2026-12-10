const extensions: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/avif": ["avif"],
};

export function validImageSignature(name: string, mime: string, bytes: Uint8Array): boolean {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  if (!extensions[mime]?.includes(extension)) return false;
  const starts = (...signature: number[]) => signature.every((value, index) => bytes[index] === value);
  const textAt = (offset: number, length: number) => String.fromCharCode(...bytes.slice(offset, offset + length));
  if (mime === "image/jpeg") return starts(0xff, 0xd8, 0xff);
  if (mime === "image/png") return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (mime === "image/webp") return bytes.length >= 12 && textAt(0, 4) === "RIFF" && textAt(8, 4) === "WEBP";
  if (mime === "image/avif" && bytes.length >= 16 && textAt(4, 4) === "ftyp") {
    const boxSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
    if (boxSize < 16 || boxSize > bytes.length || boxSize % 4 !== 0) return false;
    for (let offset = 8; offset + 4 <= boxSize; offset += 4) {
      if (offset !== 12 && ["avif", "avis"].includes(textAt(offset, 4))) return true;
    }
  }
  return false;
}
