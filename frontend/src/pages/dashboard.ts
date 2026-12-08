import { Router } from "express";
import { prisma, requireRole } from "./auth";

export const dashboard = Router();

dashboard.get("/vendor/products", requireRole("VENDOR"), async (req, res) => { // meri shop ke products
  try {
    res.json(await prisma.product.findMany({
      where: { vendor: { userId: res.locals.user.id }, isActive: true },
      orderBy: { createdAt: "desc" },
    }));
  } catch (e) { console.error(e); res.status(500).json({ error: "Server error" }); }
});

dashboard.get("/vendor/orders", requireRole("VENDOR"), async (req, res) => { // meri shop ke orders (sirf paid)
  try {
    res.json(await prisma.vendorOrder.findMany({
      where: { vendor: { userId: res.locals.user.id }, order: { paymentStatus: "PAID" } },
      include: { items: { include: { product: { select: { title: true } } } }, order: { select: { address: true, createdAt: true } } },
      orderBy: { order: { createdAt: "desc" } },
    }));
  } catch (e) { console.error(e); res.status(500).json({ error: "Server error" }); }
});

dashboard.get("/admin/vendors", requireRole("ADMIN"), async (req, res) => { // saari shops
  try {
    res.json(await prisma.vendor.findMany({
      include: { user: { select: { email: true } } },
      orderBy: { status: "asc" },
    }));
  } catch (e) { console.error(e); res.status(500).json({ error: "Server error" }); }
});