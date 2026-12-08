import { Router } from "express";
import { prisma, requireRole } from "./auth";

export const analytics = Router();

analytics.get("/admin/analytics", requireRole("ADMIN"), async (req, res) => {
  try {
    const paidOrder = { order: { paymentStatus: "PAID" as const } };   // sirf paid orders

    const [totals, byStatus, items, vendors] = await Promise.all([
      prisma.vendorOrder.aggregate({                       // sales aur commission ka jod
        where: paidOrder,
        _sum: { subtotalPaise: true, commissionPaise: true },
        _count: true,
      }),
      prisma.vendorOrder.groupBy({                         // status ke hisaab se ginti
        by: ["status"], where: paidOrder, _count: true,
      }),
      prisma.orderItem.groupBy({                           // top selling products
        by: ["productId"], where: { vendorOrder: paidOrder },
        _sum: { quantity: true }, orderBy: { _sum: { quantity: "desc" } }, take: 5,
      }),
      prisma.vendorOrder.groupBy({                         // vendor-wise kamai
        by: ["vendorId"], where: paidOrder,
        _sum: { subtotalPaise: true, commissionPaise: true },
      }),
    ]);

    const products = await prisma.product.findMany({ where: { id: { in: items.map((i) => i.productId) } }, select: { id: true, title: true } });
    const shops = await prisma.vendor.findMany({ where: { id: { in: vendors.map((v) => v.vendorId) } }, select: { id: true, shopName: true } });

    const sales = totals._sum.subtotalPaise ?? 0;
    const commission = totals._sum.commissionPaise ?? 0;
    res.json({
      totalSalesPaise: sales,
      totalCommissionPaise: commission,
      vendorOrders: totals._count,
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
      topProducts: items.map((i) => ({
        title: products.find((p) => p.id === i.productId)?.title ?? "Unknown",
        unitsSold: i._sum.quantity ?? 0,
      })),
      vendors: vendors.map((v) => ({
        shop: shops.find((s) => s.id === v.vendorId)?.shopName ?? "Unknown",
        salesPaise: v._sum.subtotalPaise ?? 0,
        commissionPaise: v._sum.commissionPaise ?? 0,
        payoutPaise: (v._sum.subtotalPaise ?? 0) - (v._sum.commissionPaise ?? 0),
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});