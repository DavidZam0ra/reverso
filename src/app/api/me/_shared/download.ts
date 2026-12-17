interface Download {
  readonly fileName: string;
  readonly contentType: string;
}

/** Sends a file piece by piece, so a long history never has to fit in memory. */
export function download(pieces: AsyncGenerator<string>, { fileName, contentType }: Download): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await pieces.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      } catch (error) {
        console.error("export: failed", error instanceof Error ? error.message : "unknown");
        // Breaks the download, instead of leaving a file that looks complete.
        controller.error(new Error("export failed"));
      }
    },
    async cancel() {
      await pieces.return(undefined);
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": `${contentType}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
