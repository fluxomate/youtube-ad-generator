/**
 * Server-Sent Event helper used by the generation routes.
 *
 * Usage:
 *   const stream = new SSEStream();
 *   const work = (async () => {
 *     try {
 *       stream.send('status', { stage: 'enhancing' });
 *       ...
 *       stream.send('done', { ... });
 *     } catch (err) {
 *       stream.send('error', { message: err.message });
 *     } finally {
 *       stream.close();
 *     }
 *   })();
 *   return new Response(stream.body, { headers: stream.headers });
 */
export class SSEStream {
  private encoder = new TextEncoder();
  private controller!: ReadableStreamDefaultController<Uint8Array>;
  readonly body: ReadableStream<Uint8Array>;
  readonly headers = {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  };

  constructor() {
    this.body = new ReadableStream<Uint8Array>({
      start: (c) => {
        this.controller = c;
      },
    });
  }

  send(event: string, data: unknown) {
    const payload = typeof data === 'string' ? data : JSON.stringify(data);
    this.controller.enqueue(
      this.encoder.encode(`event: ${event}\ndata: ${payload}\n\n`)
    );
  }

  close() {
    try {
      this.controller.close();
    } catch {
      // already closed
    }
  }
}
