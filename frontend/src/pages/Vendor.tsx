import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

type Product = { id: string; title: string; pricePaise: number; stock: number };
type VOrder = { id: string; status: string; subtotalPaise: number; order: { address: string };
  items: { quantity: number; product: { title: string } }[] };
const next: Record<string, string> = { PLACED: "PACKED", PACKED: "SHIPPED", SHIPPED: "DELIVERED" };

export default function Vendor() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<VOrder[]>([]);
  const [shop, setShop] = useState("");
  const [form, setForm] = useState({ title: "", description: "", category: "", price: "", stock: "" });
  const [message, setMessage] = useState("");

  const load = () => {
    api("/vendor/products").then(setProducts).catch(() => {});   // vendor nahi to khali
    api("/vendor/orders").then(setOrders).catch(() => {});
  };
  useEffect(load, []);

  async function apply() {
    try { await api("/vendors", { method: "POST", body: { shopName: shop } }); setMessage("Applied. Admin approval ka wait karo, phir dobara login karo."); }
    catch (e) { setMessage((e as Error).message); }
  }
  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/products", { method: "POST", body: { title: form.title, description: form.description,
        category: form.category, pricePaise: Math.round(Number(form.price) * 100), stock: Number(form.stock) } });
      setForm({ title: "", description: "", category: "", price: "", stock: "" });
      setMessage("Product added"); load();
    } catch (e) { setMessage((e as Error).message); }
  }
  async function advance(o: VOrder) {
    try { await api(`/vendor-orders/${o.id}/status`, { method: "PATCH", body: { status: next[o.status] } }); load(); }
    catch (e) { setMessage((e as Error).message); }
  }

  const input = "rounded border p-2";
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <Link to="/" className="text-blue-600">← Products</Link>
      <h1 className="text-2xl font-bold">Vendor dashboard</h1>
      {message && <p className="text-blue-700">{message}</p>}

      <section className="space-y-2">
        <h2 className="font-semibold">Become a seller</h2>
        <input className={input} placeholder="Shop name" value={shop} onChange={(e) => setShop(e.target.value)} />
        <button onClick={apply} className="ml-2 rounded bg-blue-600 p-2 text-white">Apply</button>
      </section>

      <form onSubmit={addProduct} className="grid grid-cols-2 gap-2">
        <h2 className="col-span-2 font-semibold">Add product</h2>
        <input className={input} placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input className={input} placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
        <input className={`${input} col-span-2`} placeholder="Description (10+ chars)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <input className={input} placeholder="Price in ₹" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        <input className={input} placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
        <button className="col-span-2 rounded bg-green-600 p-2 text-white">Add product</button>
      </form>

      <section>
        <h2 className="font-semibold">My products</h2>
        {products.map((p) => <p key={p.id} className="border-b py-1">{p.title} · ₹{(p.pricePaise / 100).toFixed(2)} · stock {p.stock}</p>)}
      </section>

      <section>
        <h2 className="font-semibold">Orders</h2>
        {orders.map((o) => (
          <div key={o.id} className="border-b py-2">
            <p>{o.items.map((i) => `${i.product.title} ×${i.quantity}`).join(", ")} · ₹{(o.subtotalPaise / 100).toFixed(2)}</p>
            <p className="text-sm text-gray-500">{o.order.address} · <b>{o.status}</b></p>
            {next[o.status] && <button onClick={() => advance(o)} className="text-blue-600">Mark {next[o.status]}</button>}
          </div>
        ))}
      </section>
    </div>
  );
}