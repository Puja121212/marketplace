import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../api";

declare global { interface Window { Razorpay: any } }       // checkout.js ka object

type CartData = { items: { productId: string; title: string; pricePaise: number; quantity: number }[]; totalPaise: number };

function loadRazorpay() {                                   // Razorpay ki script ek baar load karo
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Razorpay"));
    document.body.appendChild(s);
  });
}

export default function Cart() {
  const [cart, setCart] = useState<CartData>({ items: [], totalPaise: 0 });
  const [address, setAddress] = useState("");
  const [coupon, setCoupon] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const load = () => api("/cart").then(setCart).catch((e) => setMessage(e.message));
  useEffect(() => { load(); }, []);

  async function remove(id: string) {
    await api(`/cart/items/${id}`, { method: "DELETE" });
    load();
  }

  async function checkout() {
    setMessage("");
    try {
      const order = await api("/orders", { method: "POST", body: { address, couponCode: coupon || undefined } });
      const pay = await api("/payments/create", { method: "POST", body: { orderId: order.id } });
      await loadRazorpay();
      new window.Razorpay({
        key: pay.keyId,
        order_id: pay.razorpayOrderId,
        handler: async (r: unknown) => {                    // payment ke baad backend se verify
          try {
            await api("/payments/verify", { method: "POST", body: r });
            navigate("/orders");
          } catch (e) { setMessage((e as Error).message); }
        },
      }).open();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      <Link to="/" className="text-blue-600">← Products</Link>
      <h1 className="my-3 text-2xl font-bold">Your cart</h1>
      {cart.items.length === 0 && <p>Cart is empty.</p>}
      {cart.items.map((i) => (
        <div key={i.productId} className="flex items-center justify-between border-b py-2">
          <span>{i.title} × {i.quantity}</span>
          <span>₹{((i.pricePaise * i.quantity) / 100).toFixed(2)}
            <button onClick={() => remove(i.productId)} className="ml-3 text-red-600">Remove</button></span>
        </div>
      ))}
      {cart.items.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="font-semibold">Total: ₹{(cart.totalPaise / 100).toFixed(2)} (coupon checkout par lagega)</p>
          <input className="w-full rounded border p-2" placeholder="Full address (10+ chars)" value={address} onChange={(e) => setAddress(e.target.value)} />
          <input className="w-full rounded border p-2" placeholder="Coupon code (optional)" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
          <button onClick={checkout} className="w-full rounded bg-green-600 p-2 text-white">Place order & pay</button>
        </div>
      )}
      {message && <p className="mt-3 text-red-600">{message}</p>}
    </div>
  );
}