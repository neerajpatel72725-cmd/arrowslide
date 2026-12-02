const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#fff"/><path d="M15 20h22v12H25v12h24" fill="none" stroke="#18345b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="m37 14 10 6-10 6m6 12 8 6-8 6" fill="none" stroke="#3189e8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export function GET() {
  return new Response(icon, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=86400",
      "Content-Type": "image/svg+xml; charset=utf-8"
    }
  });
}
