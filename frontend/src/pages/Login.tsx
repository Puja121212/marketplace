import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

export default function Login() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();                                     // page reload roko
    setError("");
    try {
      if (mode === "register") await api("/auth/register", { method: "POST", body: form });
      const data = await api("/auth/login", { method: "POST", body: { email: form.email, password: form.password } });
      localStorage.setItem("token", data.token);            // token yaad rakho
      localStorage.setItem("refreshToken", data.refreshToken);
      navigate("/");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const input = "w-full rounded border p-2";
  return (
    <form onSubmit={submit} className="mx-auto mt-16 max-w-sm space-y-3 p-4">
      <h1 className="text-2xl font-bold">{mode === "login" ? "Login" : "Create account"}</h1>
      {mode === "register" && (
        <input className={input} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      )}
      <input className={input} placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input className={input} type="password" placeholder="Password (8+ chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      {error && <p className="text-red-600">{error}</p>}
      <button className="w-full rounded bg-blue-600 p-2 text-white">{mode === "login" ? "Login" : "Register"}</button>
      <button type="button" className="text-sm text-blue-600" onClick={() => setMode(mode === "login" ? "register" : "login")}>
        {mode === "login" ? "New here? Register" : "Have an account? Login"}
      </button>
    </form>
  );
}