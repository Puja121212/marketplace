import "dotenv/config";                       // sabse pehle .env load karo
import express from "express"; 
import cors from "cors";               // server library
import { auth, requireRole } from "./auth";
import { vendors } from "./vendor";
import { products } from "./product";
import { uploads } from "./upload";
import { search } from "./search";
import { cart } from "./cart";
import { orders } from "./order";
import { payments } from "./payment";
import { reviews } from "./review";
import { coupons } from "./coupon";
import { invoices } from "./invoice";
import { analytics } from "./analytics";
import { dashboard } from "./dashboard";

const app = express();   
app.use(cors({ origin: process.env.FRONTEND_URL ?? true }));   // sirf frontend ko allow                     // app banao
app.use(express.json());                      // JSON data padho
app.use("/api/auth", auth);
app.use("/api", vendors);
app.use("/api", products);
app.use("/api", uploads);
app.use("/api", search);
app.use("/api", cart);
app.use("/api", orders);
app.use("/api", payments);
app.use(express.static("public"));
app.use("/api", reviews);
app.use("/api", coupons);
app.use("/api", invoices);
app.use("/api", analytics);
app.use("/api", dashboard);

app.get("/api/admin/test", requireRole("ADMIN"), (req, res) => { // sirf admin
  res.json({ message: "Hello admin" });
});

export default app;                           // test aur server dono yahi use karenge