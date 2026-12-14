/** Keep decoding in memory. WebKit can fail to read Blob streams offline. */
export async function decompressGzip(bytes: ArrayBuffer): Promise<string> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser cannot decompress the local dictionary data.");
  }
  const input = new Response(bytes).body!;
  return new Response(input.pipeThrough(new DecompressionStream("gzip"))).text();
}
