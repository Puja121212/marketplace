import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";


type Product = { id: string; title: string; category: string; pricePaise: number };

export default function Products() {
  const [items, setItems] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (sort) params.set("sort", sort);
    api(`/search?${params}`).then(setItems).catch((e) => setMessage(e.message));  // search backend se
  }, [q, sort]);

  async function addToCart(id: string) {
    try {
      await api(`/cart/items/${id}`, { method: "PUT", body: { quantity: 1 } });
      setMessage("Added to cart");
    } catch (e) {
      setMessage((e as Error).message);                     // login nahi to yahan dikhega
    }
  }

  return (
    <div className="mx-auto max-w-4xl p-4">
      <div className="mb-4 flex gap-2">
        <input className="flex-1 rounded border p-2" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="rounded border p-2" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="">Sort</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="newest">Newest</option>
        </select>
        <Link to="/login" className="rounded bg-gray-200 p-2">Login</Link>
        <Link to="/cart" className="rounded bg-gray-200 p-2">Cart</Link>
        <Link to="/orders" className="rounded bg-gray-200 p-2">Orders</Link>
        <Link to="/vendor" className="rounded bg-gray-200 p-2">Sell</Link>
        <Link to="/admin" className="rounded bg-gray-200 p-2">Admin</Link>
      </div>
      {message && <p className="mb-2 text-sm text-blue-700">{message}</p>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {items.map((p) => (
          <div key={p.id} className="rounded border p-3">
            <h2 className="font-semibold">{p.title}</h2>
            <p className="text-sm text-gray-500">{p.category}</p>
            <p className="my-2">₹{(p.pricePaise / 100).toFixed(2)}</p>
            <button onClick={() => addToCart(p.id)} className="rounded bg-blue-600 px-3 py-1 text-white">Add to cart</button>
          </div>
        ))}
      </div>
    </div>
  );
}