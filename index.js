// backend/index.js
const jsonServer = require("json-server");
const cors = require("cors");

const server = jsonServer.create();
const router = jsonServer.router("db.json"); // <-- pastikan path benar
const middlewares = jsonServer.defaults();
const port = process.env.PORT || 8080;

server.use(
  cors({
    origin: "*",
    credentials: true,
  })
);

server.use(middlewares);

/**
 * Custom GET /patients dengan ?q= untuk full-text search
 * - Fields: name, mrn, nik, ihs
 * - Juga mendukung _page, _limit, _sort, _order
 */
server.get("/patients", (req, res, next) => {
  const q = (req.query.q || "").toString().trim();
  if (!q) return next(); // tanpa q -> biar default router yang handle

  const page = Math.max(1, parseInt(req.query._page, 10) || 1);
  const limit = Math.max(1, parseInt(req.query._limit, 10) || 10);
  const sortField = (req.query._sort || "name").toString();
  const sortDir =
    (req.query._order || "asc").toString().toLowerCase() === "desc"
      ? "desc"
      : "asc";

  const term = q.toLowerCase();

  // lowdb: ambil semua pasien
  const all = router.db.get("patients").value();

  // filter: cek di name/mrn/nik/ihs (case-insensitive, substring)
  const filtered = all.filter((p) => {
    const bucket = [p.name, p.mrn, p.nik, p.ihs]
      .map((v) => (v ?? "").toString().toLowerCase())
      .join(" ");
    return bucket.includes(term);
  });

  // sort (localeCompare biar natural di "id")
  filtered.sort((a, b) => {
    const A = (a?.[sortField] ?? "").toString();
    const B = (b?.[sortField] ?? "").toString();
    return sortDir === "asc"
      ? A.localeCompare(B, "id", { sensitivity: "base" })
      : B.localeCompare(A, "id", { sensitivity: "base" });
  });

  // paginate
  const total = filtered.length;
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);

  res.setHeader("X-Total-Count", String(total));
  res.setHeader("Access-Control-Expose-Headers", "X-Total-Count");
  return res.status(200).json(items);
});

// fallback default router untuk request lain
server.use(router);

server.listen(port, () => {
  console.log(`JSON Server is running on port ${port}`);
});
