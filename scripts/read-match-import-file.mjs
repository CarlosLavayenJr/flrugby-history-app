import { open } from "node:fs/promises";

export async function readImportFile(path, maxBytes) {
  const file = await open(path, "r");
  try {
    const stats = await file.stat();
    if (!stats.isFile() || stats.size > maxBytes) throw new Error(`Provide a regular file up to ${maxBytes / 1024 ** 2} MiB.`);
    const buffer = Buffer.alloc(maxBytes + 1);
    let bytes = 0;
    while (bytes < buffer.length) {
      const { bytesRead } = await file.read(buffer, bytes, buffer.length - bytes, null);
      if (!bytesRead) break;
      bytes += bytesRead;
    }
    if (bytes > maxBytes) throw new Error(`The file exceeds ${maxBytes / 1024 ** 2} MiB.`);
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytes));
  } finally {
    await file.close();
  }
}
