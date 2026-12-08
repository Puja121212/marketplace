import "dotenv/config";                       // sabse pehle .env load karo
import express from "express";                // server library
import { auth, requireRole } from "./auth";   // humari auth file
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





const app = express();                        // app banao
app.use(express.json());                      // JSON data padho
app.use("/api/auth", auth);                   // auth routes jodo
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

app.listen(4000, () => console.log("Server on http://localhost:4000")); // port 4000