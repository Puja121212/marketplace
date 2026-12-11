import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

type Order = {
  id: string; totalPaise: number; discountPaise: number; paymentStatus: string; createdAt: string;
  vendorOrders: { id: string; status: string; items: { productId: string; quantity: number }[] }[];
};

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => { api("/orders").then(setOrders).catch((e) => setMessage(e.message)); }, []);

  async function invoice(id: string) {                      // PDF token ke saath download
   const res = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/orders/${id}/invoice`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
    if (!res.ok) { setMessage("Invoice not available"); return; }
    window.open(URL.createObjectURL(await res.blob()));
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      <Link to="/" className="text-blue-600">← Products</Link>
      <h1 className="my-3 text-2xl font-bold">My orders</h1>
      {message && <p className="text-red-600">{message}</p>}
      {orders.map((o) => (
        <div key={o.id} className="mb-3 rounded border p-3">
          <p className="text-sm text-gray-500">{new Date(o.createdAt).toLocaleString()}</p>
          <p>₹{(o.totalPaise / 100).toFixed(2)} · Payment: <b>{o.paymentStatus}</b></p>
          {o.vendorOrders.map((v) => <p key={v.id} className="text-sm">Shipment: {v.status}</p>)}
          {o.paymentStatus === "PAID" && <button onClick={() => invoice(o.id)} className="mt-1 text-blue-600">Download invoice</button>}
        </div>
      ))}
    </div>
  );
}