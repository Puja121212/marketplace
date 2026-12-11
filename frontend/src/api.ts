export async function api(path: string, options: { method?: string; body?: unknown } = {}) {
  const token = localStorage.getItem("token");
 const base = import.meta.env.VITE_API_URL ?? "";          // deploy par backend ka address
const res = await fetch(`${base}/api${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data;
}