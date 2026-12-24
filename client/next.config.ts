import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const apiOrigin = originOf(process.env.NEXT_PUBLIC_API_URL, "http://localhost:8000");
const wsOrigin = wsOriginOf(process.env.NEXT_PUBLIC_WS_URL, "ws://localhost:8000/ws/chat/");

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin} ${wsOrigin}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

function originOf(value: string | undefined, fallback: string): string {
  try {
    return new URL(value ?? fallback).origin;
  } catch {
    return new URL(fallback).origin;
  }
}

function wsOriginOf(value: string | undefined, fallback: string): string {
  const raw = value ?? fallback;
  try {
    const parsed = new URL(raw.replace(/^ws/i, "http"));
    return `${raw.startsWith("wss") ? "wss" : "ws"}://${parsed.host}`;
  } catch {
    return "ws://localhost:8000";
  }
}

export default nextConfig;
