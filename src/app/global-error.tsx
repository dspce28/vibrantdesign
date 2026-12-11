"use client"; // Error boundaries must be Client Components

/** Last-resort screen. Shows what actually failed so it can be reported and fixed. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const text = error instanceof Error ? `${error.name}: ${error.message}\n\n${error.stack ?? ""}` : String(error);
  return (
    <html lang="en-IN">
      <body style={{ margin: 0, padding: 32, fontFamily: "system-ui, sans-serif", background: "#f3eee6", color: "#1a1320" }}>
        <title>Something went wrong | Vibrant Designs</title>
        <h1 style={{ fontSize: 24 }}>This page hit a problem.</h1>
        <p>
          <button onClick={() => retry()} style={{ padding: "10px 18px", borderRadius: 999, border: 0, background: "#1a1320", color: "#fff", cursor: "pointer" }}>
            Try again
          </button>{" "}
          <a href="/contact-us/" style={{ marginLeft: 12, color: "inherit" }}>
            Contact us
          </a>
        </p>
        <pre style={{ marginTop: 24, padding: 16, background: "#fff", borderRadius: 8, fontSize: 12, lineHeight: 1.45, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{text.slice(0, 2500)}</pre>
      </body>
    </html>
  );
}
