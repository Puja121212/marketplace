export async function api(path: string, options: { method?: string; body?: unknown } = {}) {
  const token = localStorage.getItem("token");              // login ke baad saved token
  const res = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),   // token ho to bhejo
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));          // JSON na ho to khali
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data;
}