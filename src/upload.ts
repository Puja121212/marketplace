import { Router } from "express";                        // routes
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3"; // S3 tools
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";    // temporary upload link
import { randomUUID } from "crypto";                     // unique file name
import { z } from "zod";                                 // input check
import { prisma, requireRole } from "./auth";

const s3 = new S3Client({                                // S3 connection
  region: "ap-south-1",                                  // Mumbai region
  endpoint: process.env.S3_ENDPOINT,                     // local mock ka address
  forcePathStyle: Boolean(process.env.S3_ENDPOINT),      // mock ke liye URL style
  requestChecksumCalculation: "WHEN_REQUIRED",           // upload link simple rakho
});

export const uploads = Router();

uploads.post("/uploads/sign", requireRole("VENDOR"), async (req, res) => {
  const input = z.object({
    productId: z.string().uuid(),
    contentType: z.enum(["image/png", "image/jpeg"]),    // sirf images
  }).safeParse(req.body);
  if (!input.success) { res.status(400).json({ error: "Invalid input" }); return; }
  try {
    const { productId, contentType } = input.data;
    const product = await prisma.product.findFirst({     // kya product meri shop ka hai?
      where: { id: productId, vendor: { userId: res.locals.user.id, status: "APPROVED" } },
    });
    if (!product) { res.status(404).json({ error: "Product not found" }); return; }
    const ext = contentType === "image/png" ? "png" : "jpg";
    const key = `products/${productId}/${randomUUID()}.${ext}`; // S3 mein file ka naam
    const url = await getSignedUrl(s3,
      new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, ContentType: contentType }),
      { expiresIn: 300 });                               // link 5 minute ka
    await prisma.product.update({ where: { id: productId }, data: { imageKeys: { push: key } } }); // naam save
    res.json({ url, key });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});