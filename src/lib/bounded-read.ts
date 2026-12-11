/** The most bytes read of one answer; sil's largest is a small fraction of it. `SIL_MAX_RESPONSE_BYTES`
 * may only lower it: the stage does, so a real answer meets the refusal aria is measured on. */
const CEILING = 1_048_576;
const lowered = Number(process.env["SIL_MAX_RESPONSE_BYTES"]);
export const MAX_RESPONSE_BYTES = Number.isSafeInteger(lowered) && lowered > 0 ? Math.min(lowered, CEILING) : CEILING;

/** An answer past MAX_RESPONSE_BYTES: asking again cannot pass, so callers tell it apart. */
export class AnswerTooLarge extends Error {
  constructor(readonly bytes: number) {
    super(`answer of at least ${bytes} bytes is past ${MAX_RESPONSE_BYTES}`);
  }
}

/** The answer parsed as JSON, or null when it is not JSON. Stops reading and throws
 * AnswerTooLarge past MAX_RESPONSE_BYTES; the caller's deadline bounds the time. */
export async function readJson(res: Response): Promise<unknown> {
  const declared = Number(res.headers.get("content-length"));
  if (declared > MAX_RESPONSE_BYTES) {
    await res.body?.cancel();
    throw new AnswerTooLarge(declared);
  }
  if (res.body === null) return null;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new AnswerTooLarge(size);
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
