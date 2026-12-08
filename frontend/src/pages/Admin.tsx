import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

type Vendor = { id: string; shopName: string; status: string; user: { email: string } };

export default function Admin() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [coupon, setCoupon] = useState({ code: "", percentOff: "10", expiresAt: "2027-12-31" });
  const [message, setMessage] = useState("");

  const load = () => {
    api("/admin/vendors").then(setVendors).catch((e) => setMessage(e.message));
    api("/admin/analytics").then(setStats).catch(() => {});
  };
  useEffect(load, []);

  async function decide(id: string, status: string) {
    try { await api(`/admin/vendors/${id}`, { method: "PATCH", body: { status } }); load(); }
    catch (e) { setMessage((e as Error).message); }
  }
  async function addCoupon(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/admin/coupons", { method: "POST", body: { code: coupon.code, percentOff: Number(coupon.percentOff), expiresAt: coupon.expiresAt } });
      setMessage("Coupon created");
    } catch (e) { setMessage((e as Error).message); }
  }
  const rs = (p: number) => `₹${(p / 100).toFixed(2)}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <Link to="/" className="text-blue-600">← Products</Link>
      <h1 className="text-2xl font-bold">Admin</h1>
      {message && <p className="text-blue-700">{message}</p>}

      {stats && (
        <section className="rounded border p-3">
          <h2 className="font-semibold">Analytics</h2>
          <p>Sales: {rs(stats.totalSalesPaise)} · Commission: {rs(stats.totalCommissionPaise)} · Orders: {stats.vendorOrders}</p>
          {stats.vendors.map((v: any) => <p key={v.shop} className="text-sm">{v.shop}: payout {rs(v.payoutPaise)}</p>)}
          {stats.topProducts.map((p: any) => <p key={p.title} className="text-sm">Top: {p.title} ({p.unitsSold} sold)</p>)}
        </section>
      )}

      <section>
        <h2 className="font-semibold">Vendors</h2>
        {vendors.map((v) => (
          <div key={v.id} className="flex items-center justify-between border-b py-2">
            <span>{v.shopName} ({v.user.email}) · <b>{v.status}</b></span>
            {v.status === "PENDING" && <span>
              <button onClick={() => decide(v.id, "APPROVED")} className="mr-2 text-green-700">Approve</button>
              <button onClick={() => decide(v.id, "REJECTED")} className="text-red-600">Reject</button></span>}
          </div>
        ))}
      </section>

      <form onSubmit={addCoupon} className="flex flex-wrap gap-2">
        <h2 className="w-full font-semibold">New coupon</h2>
        <input className="rounded border p-2" placeholder="CODE" value={coupon.code} onChange={(e) => setCoupon({ ...coupon, code: e.target.value })} />
        <input className="w-20 rounded border p-2" value={coupon.percentOff} onChange={(e) => setCoupon({ ...coupon, percentOff: e.target.value })} />
        <input className="rounded border p-2" value={coupon.expiresAt} onChange={(e) => setCoupon({ ...coupon, expiresAt: e.target.value })} />
        <button className="rounded bg-blue-600 p-2 text-white">Create</button>
      </form>
    </div>
  );
}