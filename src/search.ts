import { Router } from "express";                          // routes
import { Client } from "@elastic/elasticsearch";           // search engine client
import { z } from "zod";                                   // input check
import { prisma, requireRole } from "./auth";

const es = new Client({ node: "http://localhost:9200" });  // Elasticsearch ka address
const index = "products";                                  // index = search wali table
export const search = Router();

function toDoc(p: { title: string; description: string; category: string; pricePaise: number; createdAt: Date }) {
  return { title: p.title, description: p.description, category: p.category, pricePaise: p.pricePaise, createdAt: p.createdAt };
}                                                          // sirf search wali fields

export async function syncProduct(id: string) {            // ek product ko search mein update karo
  try {
    const p = await prisma.product.findUnique({ where: { id } });
    if (p && p.isActive) await es.index({ index, id, document: toDoc(p), refresh: true });
    else await es.delete({ index, id }, { ignore: [404] }); // deleted product hatao
  } catch (e) {
    console.error("Search sync failed", e);                // search band ho to bhi product save rahe
  }
}

search.post("/admin/reindex", requireRole("ADMIN"), async (req, res) => { // sab dobara index karo
  try {
    await es.indices.delete({ index, ignore_unavailable: true });
    await es.indices.create({ index, mappings: { properties: {
      title: { type: "text" },                             // text = words se search
      description: { type: "text" },
      category: { type: "keyword" },                       // keyword = exact filter
      pricePaise: { type: "integer" },
      createdAt: { type: "date" },
    } } });
    const all = await prisma.product.findMany({ where: { isActive: true } });
    if (all.length) await es.bulk({ refresh: true,         // ek saath bhejo
      operations: all.flatMap((p) => [{ index: { _index: index, _id: p.id } }, toDoc(p)]) });
    res.json({ indexed: all.length });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Reindex failed" });
  }
});

const query = z.object({                                   // URL ke options
  q: z.string().optional(),
  category: z.string().optional(),
  minPrice: z.coerce.number().int().optional(),            // coerce: text ko number banao
  maxPrice: z.coerce.number().int().optional(),
  sort: z.enum(["price_asc", "price_desc", "newest"]).optional(),
});

search.get("/search", async (req, res) => {
  const input = query.safeParse(req.query);
  if (!input.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { q, category, minPrice, maxPrice, sort } = input.data;
  const filter: object[] = [];                             // filters ki list
  if (category) filter.push({ term: { category } });
  if (minPrice !== undefined || maxPrice !== undefined)
    filter.push({ range: { pricePaise: { gte: minPrice, lte: maxPrice } } });
  const sorts = {
    price_asc: [{ pricePaise: "asc" as const }],
    price_desc: [{ pricePaise: "desc" as const }],
    newest: [{ createdAt: "desc" as const }],
  };
  try {
    const result = await es.search({ index, size: 20,
      query: { bool: {
        must: q ? [{ multi_match: { query: q, fields: ["title^2", "description"], fuzziness: "AUTO" } }] : [],
        filter,                                            // ^2 = title zyada important, fuzziness = spelling galti maaf
      } },
      sort: sort ? sorts[sort] : undefined,
    });
    res.json(result.hits.hits.map((h) => ({ id: h._id, ...(h._source as object) })));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Search failed" });
  }
});