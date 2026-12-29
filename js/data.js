/* ==========================================================
   data.js : THE ONLY STORAGE FILE
   Every module exposes: list, get, create, update, remove.
   Screens never touch localStorage directly. To move to a
   real API later, replace the bodies of these functions only.
   ========================================================== */
(function (global) {
  "use strict";

  var PREFIX = "pos_v1_";
  var SEED_FLAG = PREFIX + "seeded";

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function now() { return new Date().toISOString(); }
  function today() { return new Date().toISOString().slice(0, 10); }

  function readTable(name) {
    try {
      var raw = localStorage.getItem(PREFIX + name);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }
  function writeTable(name, rows) {
    localStorage.setItem(PREFIX + name, JSON.stringify(rows));
  }

  /* ---- Audit log: written automatically, never edited ---- */
  function audit(action, entity, entityId, detail) {
    var log = readTable("audit_log");
    var session = getSession();
    log.unshift({
      id: uid("log"),
      at: now(),
      user: session ? session.name : "system",
      action: action,
      entity: entity,
      entityId: entityId || "",
      detail: detail || ""
    });
    writeTable("audit_log", log.slice(0, 2000));
  }

  /* ---- Generic module factory ---- */
  function makeModule(name, opts) {
    opts = opts || {};
    var api = {
      name: name,
      softDelete: !!opts.softDelete,
      list: function (filterFn) {
        var rows = readTable(name);
        return filterFn ? rows.filter(filterFn) : rows;
      },
      get: function (id) {
        return readTable(name).find(function (r) { return r.id === id; }) || null;
      },
      create: function (data) {
        var rows = readTable(name);
        var row = Object.assign({ id: uid(name.slice(0, 3)), createdAt: now(), updatedAt: now() }, data);
        if (opts.beforeSave) opts.beforeSave(row, rows);
        rows.unshift(row);
        writeTable(name, rows);
        audit("create", name, row.id, opts.label ? opts.label(row) : "");
        return row;
      },
      update: function (id, data) {
        var rows = readTable(name);
        var idx = rows.findIndex(function (r) { return r.id === id; });
        if (idx < 0) throw new Error("Record not found");
        if (rows[idx].locked) throw new Error("This record is locked and cannot be edited");
        rows[idx] = Object.assign({}, rows[idx], data, { updatedAt: now() });
        writeTable(name, rows);
        audit("update", name, id, opts.label ? opts.label(rows[idx]) : "");
        return rows[idx];
      },
      /* Hard delete for normal master data; soft (cancel) for protected ones */
      remove: function (id, reason) {
        var rows = readTable(name);
        var idx = rows.findIndex(function (r) { return r.id === id; });
        if (idx < 0) throw new Error("Record not found");
        if (api.softDelete) {
          if (!reason || !String(reason).trim()) throw new Error("A reason is required to cancel this record");
          rows[idx] = Object.assign({}, rows[idx], {
            status: "cancelled", cancelledAt: now(), cancelReason: String(reason).trim(), locked: true
          });
          writeTable(name, rows);
          audit("cancel", name, id, "Reason: " + reason);
          return rows[idx];
        }
        var removed = rows.splice(idx, 1)[0];
        writeTable(name, rows);
        audit("delete", name, id, opts.label ? opts.label(removed) : "");
        return removed;
      }
    };
    return api;
  }

  /* ---- Session (demo only, no real passwords) ---- */
  function getSession() {
    try { return JSON.parse(localStorage.getItem(PREFIX + "session")) || null; }
    catch (e) { return null; }
  }
  function setSession(s) { localStorage.setItem(PREFIX + "session", JSON.stringify(s)); }
  function clearSession() { localStorage.removeItem(PREFIX + "session"); }

  /* ---- Modules ---- */
  var Data = {
    categories: makeModule("categories", { label: function (r) { return r.name; } }),
    brands: makeModule("brands", { label: function (r) { return r.name; } }),
    units: makeModule("units", { label: function (r) { return r.name + " (" + r.short + ")"; } }),
    products: makeModule("products", {
      label: function (r) { return r.name; },
      beforeSave: function (row) {
        row.price = Number(row.price) || 0;
        row.cost = Number(row.cost) || 0;
        row.stock = Number(row.stock) || 0;
        row.reorderLevel = Number(row.reorderLevel) || 0;
      }
    }),
    customers: makeModule("customers", { label: function (r) { return r.name; } }),
    suppliers: makeModule("suppliers", { label: function (r) { return r.name; } }),
    branches: makeModule("branches", { label: function (r) { return r.name; } }),
    taxRates: makeModule("taxRates", { label: function (r) { return r.name + " " + r.percent + "%"; } }),
    discounts: makeModule("discounts", { label: function (r) { return r.name; } }),
    expenses: makeModule("expenses", { softDelete: true, label: function (r) { return r.title + " " + r.amount; } }),
    purchases: makeModule("purchases", { softDelete: true, label: function (r) { return r.ref + " " + r.total; } }),
    adjustments: makeModule("adjustments", { softDelete: true, label: function (r) { return r.productName + " " + r.qty; } }),
    sales: makeModule("sales", { softDelete: true, label: function (r) { return r.ref + " " + r.total; } }),
    returns: makeModule("returns", { softDelete: true, label: function (r) { return r.ref + " " + r.total; } }),
    heldBills: makeModule("heldBills", { label: function (r) { return r.ref; } }),
    creditLedger: makeModule("creditLedger", { softDelete: true, label: function (r) { return r.customerName + " " + r.amount; } }),
    shifts: makeModule("shifts", { softDelete: true, label: function (r) { return r.cashier + " " + r.date; } }),
    commissions: makeModule("commissions", { label: function (r) { return r.salesman + " " + r.amount; } }),
    users: makeModule("users", { label: function (r) { return r.name + " (" + r.role + ")"; } }),
    notifications: makeModule("notifications", { label: function (r) { return r.title; } }),
    auditLog: makeModule("audit_log", { label: function (r) { return r.action; } }),
    contactMessages: makeModule("contactMessages", { label: function (r) { return r.name; } }),
    tenants: makeModule("tenants", { label: function (r) { return r.shopName; } }),
    plans: makeModule("plans", { label: function (r) { return r.name; } }),
    subscriptions: makeModule("subscriptions", { softDelete: true, label: function (r) { return r.tenantName; } }),
    subscriptionPayments: makeModule("subscriptionPayments", { softDelete: true, label: function (r) { return r.ref + " " + r.amount; } }),
    labels: makeModule("labels", { label: function (r) { return r.productName; } })
  };

  /* Read-only helper for the audit log (screens use list) */
  Data.audit = audit;
  Data.today = today;
  Data.uid = uid;
  Data.now = now;
  Data.readTable = readTable;
  Data.writeTable = writeTable;
  Data.session = { get: getSession, set: setSession, clear: clearSession };

  /* ---- Sample data (realistic, not invented metrics) ---- */
  function seed() {
    if (localStorage.getItem(SEED_FLAG)) return;
    var t = today();
    var d = function (n) { var x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };

    writeTable("categories", [
      { id: "cat1", name: "Groceries", createdAt: now() },
      { id: "cat2", name: "Beverages", createdAt: now() },
      { id: "cat3", name: "Snacks", createdAt: now() },
      { id: "cat4", name: "Household", createdAt: now() }
    ]);
    writeTable("brands", [
      { id: "br1", name: "Nestle", createdAt: now() },
      { id: "br2", name: "Olpers", createdAt: now() },
      { id: "br3", name: "Lays", createdAt: now() },
      { id: "br4", name: "Generic", createdAt: now() }
    ]);
    writeTable("units", [
      { id: "u1", name: "Piece", short: "pc", createdAt: now() },
      { id: "u2", name: "Kilogram", short: "kg", createdAt: now() },
      { id: "u3", name: "Litre", short: "L", createdAt: now() },
      { id: "u4", name: "Packet", short: "pkt", createdAt: now() }
    ]);
    writeTable("branches", [
      { id: "b1", name: "Main Branch", address: "Shop 12, Main Market", phone: "0300-0000000", createdAt: now() }
    ]);
    writeTable("taxRates", [
      { id: "tx0", name: "No Tax", percent: 0, createdAt: now() },
      { id: "tx1", name: "GST", percent: 17, createdAt: now() }
    ]);
    writeTable("products", [
      { id: "p1", name: "Sugar 1kg", sku: "SUG-1", barcode: "8901000000011", categoryId: "cat1", brandId: "br4", unitId: "u2", price: 180, cost: 150, stock: 40, reorderLevel: 10, taxId: "tx0", createdAt: now() },
      { id: "p2", name: "Olpers Milk 1L", sku: "MLK-1", barcode: "8901000000028", categoryId: "cat2", brandId: "br2", unitId: "u3", price: 230, cost: 205, stock: 25, reorderLevel: 8, taxId: "tx0", createdAt: now() },
      { id: "p3", name: "Nescafe Classic 50g", sku: "COF-50", barcode: "8901000000035", categoryId: "cat2", brandId: "br1", unitId: "u4", price: 420, cost: 370, stock: 6, reorderLevel: 5, taxId: "tx1", createdAt: now() },
      { id: "p4", name: "Lays Classic 52g", sku: "CHP-52", barcode: "8901000000042", categoryId: "cat3", brandId: "br3", unitId: "u4", price: 80, cost: 62, stock: 60, reorderLevel: 15, taxId: "tx0", createdAt: now() },
      { id: "p5", name: "Dish Soap 500ml", sku: "DSH-5", barcode: "8901000000059", categoryId: "cat4", brandId: "br4", unitId: "u3", price: 150, cost: 120, stock: 3, reorderLevel: 5, taxId: "tx1", createdAt: now() }
    ]);
    writeTable("customers", [
      { id: "c1", name: "Ali Raza", phone: "0300-1111111", email: "", creditLimit: 5000, points: 120, createdAt: now() },
      { id: "c2", name: "Sara Khan", phone: "0321-2222222", email: "sara@example.com", creditLimit: 3000, points: 40, createdAt: now() }
    ]);
    writeTable("suppliers", [
      { id: "s1", name: "Metro Wholesale", phone: "021-3333333", email: "", address: "Wholesale Market", createdAt: now() }
    ]);
    writeTable("discounts", [
      { id: "dc1", name: "Weekend 10%", percent: 10, active: true, createdAt: now() }
    ]);
    writeTable("expenses", [
      { id: "ex1", title: "Electricity bill", category: "Utilities", amount: 4200, date: d(1), status: "active", createdAt: now() }
    ]);
    writeTable("users", [
      { id: "us1", name: "Owner Demo", email: "owner@demo.shop", role: "owner", commissionPct: 0, active: true, createdAt: now() },
      { id: "us2", name: "Cashier Demo", email: "cashier@demo.shop", role: "cashier", commissionPct: 2, active: true, createdAt: now() }
    ]);
    writeTable("sales", [
      { id: "sl1", ref: "INV-0001", date: t, customerId: "c1", customerName: "Ali Raza", cashier: "Cashier Demo", items: [{ productId: "p1", name: "Sugar 1kg", qty: 2, price: 180, lineTotal: 360 }], subtotal: 360, discount: 0, tax: 0, total: 360, paid: 360, method: "cash", status: "active", createdAt: now() },
      { id: "sl2", ref: "INV-0002", date: t, customerId: "", customerName: "Walk-in", cashier: "Cashier Demo", items: [{ productId: "p4", name: "Lays Classic 52g", qty: 3, price: 80, lineTotal: 240 }], subtotal: 240, discount: 0, tax: 0, total: 240, paid: 240, method: "cash", status: "active", createdAt: now() }
    ]);
    writeTable("purchases", [
      { id: "pu1", ref: "PO-0001", date: d(3), supplierId: "s1", supplierName: "Metro Wholesale", items: [{ productId: "p5", name: "Dish Soap 500ml", qty: 10, cost: 120, lineTotal: 1200 }], total: 1200, status: "active", createdAt: now() }
    ]);
    writeTable("adjustments", []);
    writeTable("returns", []);
    writeTable("heldBills", []);
    writeTable("creditLedger", [
      { id: "cl1", customerId: "c1", customerName: "Ali Raza", date: t, type: "credit", amount: 0, note: "Opening", status: "active", createdAt: now() }
    ]);
    writeTable("shifts", []);
    writeTable("commissions", []);
    writeTable("notifications", [
      { id: "n1", title: "Low stock: Dish Soap 500ml", body: "Stock is below reorder level.", read: false, createdAt: now() }
    ]);
    writeTable("contactMessages", []);
    writeTable("tenants", [
      { id: "t1", shopName: "Demo Super Store", owner: "Owner Demo", email: "owner@demo.shop", planId: "pl1", status: "active", createdAt: now() }
    ]);
    writeTable("plans", [
      { id: "pl1", name: "Standard", priceMonthly: 6000, currency: "PKR", features: "Unlimited products, 2 users, 1 branch", createdAt: now() }
    ]);
    writeTable("subscriptions", [
      { id: "sub1", tenantId: "t1", tenantName: "Demo Super Store", planId: "pl1", startDate: d(30), endDate: d(-0), status: "active", createdAt: now() }
    ]);
    writeTable("subscriptionPayments", [
      { id: "sp1", ref: "SP-0001", tenantId: "t1", amount: 6000, date: d(30), method: "bank transfer", status: "active", createdAt: now() }
    ]);
    writeTable("labels", []);
    writeTable("audit_log", [
      { id: "lg1", at: now(), user: "system", action: "seed", entity: "system", entityId: "", detail: "Sample data loaded" }
    ]);
    localStorage.setItem(SEED_FLAG, "1");
  }

  /* ---- Export / Import (JSON) ---- */
  Data.exportAll = function () {
    var out = { exportedAt: now(), app: "CodeFaiz POS", version: 1, tables: {} };
    Object.keys(Data).forEach(function (k) {
      if (Data[k] && Data[k].name) out.tables[Data[k].name] = readTable(Data[k].name);
    });
    return out;
  };
  Data.importAll = function (json) {
    if (!json || !json.tables) throw new Error("This file is not a valid backup");
    Object.keys(json.tables).forEach(function (name) {
      if (!Array.isArray(json.tables[name])) throw new Error("Table " + name + " is invalid");
    });
    Object.keys(json.tables).forEach(function (name) { writeTable(name, json.tables[name]); });
    audit("import", "system", "", "Backup imported");
    return true;
  };
  Data.resetDemo = function () {
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k);
    });
    seed();
  };

  seed();
  global.Data = Data;
})(window);