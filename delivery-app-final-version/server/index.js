const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const { nanoid } = require("nanoid");

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "change_me";

const DB_PATH = path.join(__dirname, "db.json");

function readDb() {
  const raw = fs.readFileSync(DB_PATH, "utf-8");
  return JSON.parse(raw);
}
function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

// Seed hashe dla kont testowych (gdyby brakowało)
(function ensureSeedHashes() {
  const db = readDb();
  let changed = false;

  const admin = db.users.find((u) => u.email === "admin@a.pl");
  const driver = db.users.find((u) => u.email === "driver@a.pl");

  if (admin && !admin.passwordHash) {
    admin.passwordHash = bcrypt.hashSync("admin123", 10);
    changed = true;
  }
  if (driver && !driver.passwordHash) {
    driver.passwordHash = bcrypt.hashSync("driver123", 10);
    changed = true;
  }

  if (changed) writeDb(db);
})();

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, JWT_SECRET, {
    expiresIn: "2h",
  });
}

function authRequired(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Brak tokena" });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ message: "Nieprawidłowy token" });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.user?.role;
    if (!role || !roles.includes(role)) {
      return res.status(403).json({ message: "Brak uprawnień" });
    }
    next();
  };
}

// -------- AUTH --------

app.post("/auth/register", (req, res) => {
  const { email, password, role } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: "Email i hasło wymagane" });
  if (role !== "DRIVER" && role !== "ADMIN") return res.status(400).json({ message: "Nieprawidłowa rola" });

  const db = readDb();
  const exists = db.users.some((u) => u.email.toLowerCase() === String(email).toLowerCase());
  if (exists) return res.status(409).json({ message: "Email już istnieje" });

  const user = {
    id: nanoid(),
    email,
    passwordHash: bcrypt.hashSync(password, 10),
    role,
  };

  db.users.push(user);
  writeDb(db);

  const token = signToken(user);
  res.json({ token, email: user.email, role: user.role });
});

app.post("/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: "Email i hasło wymagane" });

  const db = readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase());
  if (!user) return res.status(401).json({ message: "Złe dane logowania" });

  const ok = bcrypt.compareSync(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: "Złe dane logowania" });

  const token = signToken(user);
  res.json({ token, email: user.email, role: user.role });
});

// -------- DELIVERIES --------

// GET list: DRIVER widzi tylko aktywne, ADMIN może widzieć wszystkie przez ?all=1
app.get("/deliveries", authRequired, requireRole("DRIVER", "ADMIN"), (req, res) => {
  const db = readDb();
  const all = req.query.all === "1";

  const deliveries =
    all && req.user.role === "ADMIN"
      ? db.deliveries
      : db.deliveries.filter((d) => d.status !== "DONE");

  res.json({ deliveries });
});

// POST create delivery (ADMIN)
app.post("/deliveries", authRequired, requireRole("ADMIN"), (req, res) => {
  const { title, items } = req.body || {};
  if (!title) return res.status(400).json({ message: "Brak tytułu dostawy" });

  const db = readDb();

  const delivery = {
    id: nanoid(),
    title: String(title),
    status: "PENDING",
    items: Array.isArray(items)
      ? items.map((it) => ({
          id: nanoid(),
          name: String(it?.name ?? "Składnik"),
          qty: Number(it?.qty ?? 1),
          done: false,
        }))
      : [],
  };

  db.deliveries.unshift(delivery);
  writeDb(db);

  res.status(201).json({ delivery });
});

// GET details (DRIVER/ADMIN)
app.get("/deliveries/:id", authRequired, requireRole("DRIVER", "ADMIN"), (req, res) => {
  const db = readDb();
  const d = db.deliveries.find((x) => x.id === req.params.id);
  if (!d) return res.status(404).json({ message: "Nie znaleziono dostawy" });
  res.json({ delivery: d });
});

// PATCH title (ADMIN)
app.patch("/deliveries/:id", authRequired, requireRole("ADMIN"), (req, res) => {
  const { title } = req.body || {};

  const db = readDb();
  const d = db.deliveries.find((x) => x.id === req.params.id);
  if (!d) return res.status(404).json({ message: "Nie znaleziono dostawy" });

  if (typeof title === "string" && title.trim()) d.title = title.trim();

  writeDb(db);
  res.json({ delivery: d });
});

// DELETE delivery (ADMIN)
app.delete("/deliveries/:id", authRequired, requireRole("ADMIN"), (req, res) => {
  const db = readDb();
  const before = db.deliveries.length;
  db.deliveries = db.deliveries.filter((x) => x.id !== req.params.id);

  if (db.deliveries.length === before) {
    return res.status(404).json({ message: "Nie znaleziono dostawy" });
  }

  writeDb(db);
  res.json({ ok: true });
});

// POST add item (ADMIN)
app.post("/deliveries/:id/items", authRequired, requireRole("ADMIN"), (req, res) => {
  const { name, qty } = req.body || {};

  const db = readDb();
  const d = db.deliveries.find((x) => x.id === req.params.id);
  if (!d) return res.status(404).json({ message: "Nie znaleziono dostawy" });

  const item = {
    id: nanoid(),
    name: String(name ?? "Składnik"),
    qty: Number(qty ?? 1),
    done: false,
  };

  d.items.push(item);
  writeDb(db);

  res.status(201).json({ delivery: d });
});

// PATCH item (DRIVER/ADMIN) - jedna wersja
app.patch("/deliveries/:id/items/:itemId", authRequired, requireRole("DRIVER", "ADMIN"), (req, res) => {
  const { done, name, qty } = req.body || {};
  const db = readDb();

  const d = db.deliveries.find((x) => x.id === req.params.id);
  if (!d) return res.status(404).json({ message: "Nie znaleziono dostawy" });

  const it = d.items.find((x) => x.id === req.params.itemId);
  if (!it) return res.status(404).json({ message: "Nie znaleziono składnika" });

  if (req.user.role === "DRIVER") {
    if (typeof done === "undefined") return res.status(400).json({ message: "Brak pola done" });
    it.done = Boolean(done);
  }

  if (req.user.role === "ADMIN") {
    if (typeof done !== "undefined") it.done = Boolean(done);
    if (typeof name === "string" && name.trim()) it.name = name.trim();
    if (typeof qty !== "undefined") it.qty = Number(qty);
  }

  writeDb(db);
  res.json({ delivery: d });
});

// DELETE item (ADMIN)
app.delete("/deliveries/:id/items/:itemId", authRequired, requireRole("ADMIN"), (req, res) => {
  const db = readDb();
  const d = db.deliveries.find((x) => x.id === req.params.id);
  if (!d) return res.status(404).json({ message: "Nie znaleziono dostawy" });

  const before = d.items.length;
  d.items = d.items.filter((x) => x.id !== req.params.itemId);
  if (d.items.length === before) return res.status(404).json({ message: "Nie znaleziono składnika" });

  writeDb(db);
  res.json({ delivery: d });
});

// Complete delivery (DRIVER/ADMIN) - wymaga, by wszystkie itemy były done
app.patch("/deliveries/:id/complete", authRequired, requireRole("DRIVER", "ADMIN"), (req, res) => {
  const db = readDb();
  const d = db.deliveries.find((x) => x.id === req.params.id);
  if (!d) return res.status(404).json({ message: "Nie znaleziono dostawy" });

  const allDone = (d.items || []).every((x) => x.done);
  if (!allDone) return res.status(400).json({ message: "Najpierw zatwierdź wszystkie składniki" });

  d.status = "DONE";
  writeDb(db);
  res.json({ ok: true });
});

// test admin
app.get("/admin/ping", authRequired, requireRole("ADMIN"), (req, res) => {
  res.json({ ok: true, message: "ADMIN OK" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("Test users:");
  console.log("ADMIN  -> admin@a.pl / admin123");
  console.log("DRIVER -> driver@a.pl / driver123");
});
