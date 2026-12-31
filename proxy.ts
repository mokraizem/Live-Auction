import { NextResponse, type NextRequest } from "next/server";

/** Only scripts that carry this visit's random number run, so a script someone slips into a page does nothing. */
export function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID();
  const policy = [
    "default-src 'self'",
    // WebAssembly unpacks the 3D models. Next's development tools need eval.
    `script-src 'self' 'nonce-${nonce}' 'wasm-unsafe-eval'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", // React writes style attributes
    "img-src 'self' blob: data:",
    "connect-src 'self' blob:", // blob: the textures inside the 3D models
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy); // Next reads the number from here
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: "/((?!_next/).*)" };
