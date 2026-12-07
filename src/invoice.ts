import { Router } from "express";
import PDFDocument from "pdfkit";                          // PDF banane wali library
import { prisma, requireRole } from "./auth";

export const invoices = Router();

const rupees = (paise: number) => `Rs. ${(paise / 100).toFixed(2)}`; // paise ko rupees text mein

invoices.get("/orders/:id/invoice", requireRole("CUSTOMER"), async (req, res) => {
  try {
    const order = await prisma.order.findFirst({           // sirf apna aur paid order
      where: { id: req.params.id, customerId: res.locals.user.id, paymentStatus: "PAID" },
      include: {
        customer: { select: { name: true, email: true } },
        vendorOrders: { include: { vendor: true, items: { include: { product: true } } } },
      },
    });
    if (!order) { res.status(404).json({ error: "Paid order not found" }); return; }

    res.setHeader("Content-Type", "application/pdf");      // browser ko batao ye PDF hai
    res.setHeader("Content-Disposition", `attachment; filename="invoice-${order.id.slice(0, 8)}.pdf"`);
    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);                                         // PDF seedha response mein bhejo

    doc.fontSize(20).text("Tax Invoice");
    doc.fontSize(10).moveDown()
      .text(`Invoice for order: ${order.id}`)
      .text(`Date: ${order.createdAt.toDateString()}`)
      .text(`Customer: ${order.customer.name} (${order.customer.email})`)
      .text(`Ship to: ${order.address}`).moveDown();

    for (const vo of order.vendorOrders) {                 // har shop ka alag hissa
      doc.fontSize(12).text(`Sold by: ${vo.vendor.shopName}`);
      for (const item of vo.items) {
        doc.fontSize(10).text(
          `${item.product.title}  x${item.quantity}  @ ${rupees(item.unitPricePaise)}  =  ${rupees(item.unitPricePaise * item.quantity)}`
        );
      }
      doc.moveDown(0.5);
    }

    doc.moveDown();
    if (order.discountPaise > 0) doc.text(`Discount: -${rupees(order.discountPaise)}`);
    doc.fontSize(14).text(`Total paid: ${rupees(order.totalPaise)}`);
    doc.end();                                             // PDF poora
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ error: "Server error" });
  }
});