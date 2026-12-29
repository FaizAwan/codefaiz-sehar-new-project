/* ==========================================================
   modules.js : configuration for each CRUD screen.
   The generic engine (crud.js) renders them all.
   ========================================================== */
(function (global) {
  "use strict";

  function opts(store, labelKey) {
    return function () {
      return Data[store].list().map(function (r) {
        return { value: r.id, label: r[labelKey || "name"] };
      });
    };
  }
  function money(v) { return UI.money(v); }
  function stat(r) { return UI.badge(r.status || "active"); }

  var MOD = {
    products: {
      title: "Products", singular: "Product", group: "Catalog", store: "products",
      description: "Items you sell. Price is what the customer pays; cost is what you paid.",
      searchFields: ["name", "sku", "barcode"],
      filters: [
        { key: "low", label: "Low stock", fn: function (r) { return r.stock <= r.reorderLevel; } },
        { key: "out", label: "Out of stock", fn: function (r) { return r.stock <= 0; } }
      ],
      columns: [
        { key: "name", label: "Name" }, { key: "sku", label: "SKU" },
        { key: "price", label: "Price", num: true, render: function (r) { return money(r.price); } },
        { key: "stock", label: "Stock", num: true, render: function (r) {
          return r.stock <= r.reorderLevel ? '<span class="badge warn">' + r.stock + "</span>" : r.stock; } }
      ],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "sku", label: "SKU", required: true, pattern: /^[A-Za-z0-9-]+$/, patternMsg: "Letters, numbers and dashes only." },
        { key: "barcode", label: "Barcode", pattern: /^\d{8,14}$/, patternMsg: "8 to 14 digits." },
        { key: "categoryId", label: "Category", type: "select", options: opts("categories") },
        { key: "brandId", label: "Brand", type: "select", options: opts("brands") },
        { key: "unitId", label: "Unit", type: "select", options: opts("units", "short") },
        { key: "price", label: "Sale price", type: "money", required: true, min: 0, step: "0.01" },
        { key: "cost", label: "Cost price", type: "money", min: 0, step: "0.01" },
        { key: "stock", label: "Stock on hand", type: "number", min: 0, default: 0 },
        { key: "reorderLevel", label: "Reorder level", type: "number", min: 0, default: 5 },
        { key: "taxId", label: "Tax rate", type: "select", options: opts("taxRates") }
      ],
      beforeSave: function (d) {
        if (d.price !== "" && d.cost !== "" && d.cost > d.price) throw new Error("Sale price must be at least the cost price.");
        return d;
      }
    },

    categories: {
      title: "Categories", singular: "Category", group: "Catalog", store: "categories",
      description: "Group products (for example Groceries, Beverages).",
      searchFields: ["name"],
      columns: [{ key: "name", label: "Name" }],
      fields: [{ key: "name", label: "Name", required: true }]
    },

    brands: {
      title: "Brands", singular: "Brand", group: "Catalog", store: "brands",
      description: "Manufacturers or brand names.",
      searchFields: ["name"],
      columns: [{ key: "name", label: "Name" }],
      fields: [{ key: "name", label: "Name", required: true }]
    },

    units: {
      title: "Units", singular: "Unit", group: "Catalog", store: "units",
      description: "How products are measured (piece, kg, litre, packet).",
      searchFields: ["name", "short"],
      columns: [{ key: "name", label: "Name" }, { key: "short", label: "Short" }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "short", label: "Short form", required: true, placeholder: "kg" }
      ]
    },

    customers: {
      title: "Customers", singular: "Customer", group: "People", store: "customers",
      description: "Regular customers, loyalty points and credit limit.",
      searchFields: ["name", "phone", "email"],
      columns: [
        { key: "name", label: "Name" }, { key: "phone", label: "Phone" },
        { key: "points", label: "Points", num: true }, { key: "creditLimit", label: "Credit limit", num: true, render: function (r) { return money(r.creditLimit); } }
      ],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "phone", label: "Phone", required: true, pattern: /^[0-9+\- ]{7,20}$/, patternMsg: "Enter a valid phone." },
        { key: "email", label: "Email", type: "email" },
        { key: "creditLimit", label: "Credit limit", type: "money", min: 0, default: 0 },
        { key: "points", label: "Loyalty points", type: "number", min: 0, default: 0 }
      ]
    },

    suppliers: {
      title: "Suppliers", singular: "Supplier", group: "People", store: "suppliers",
      description: "Who you buy stock from.",
      searchFields: ["name", "phone"],
      columns: [{ key: "name", label: "Name" }, { key: "phone", label: "Phone" }, { key: "address", label: "Address" }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email", type: "email" },
        { key: "address", label: "Address", type: "textarea" }
      ]
    },

    users: {
      title: "Users & roles", singular: "User", group: "People", store: "users",
      description: "Staff accounts. Owner can do everything; cashier runs the counter.",
      searchFields: ["name", "email", "role"],
      columns: [{ key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "role", label: "Role" },
        { key: "commissionPct", label: "Commission %", num: true }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "role", label: "Role", type: "select", required: true, options: function () {
          return [{ value: "owner", label: "Owner" }, { value: "cashier", label: "Cashier" }]; } },
        { key: "commissionPct", label: "Commission %", type: "number", min: 0, default: 0, step: "0.1" },
        { key: "active", label: "Active", type: "checkbox", default: true, hint: "Can log in" }
      ]
    },

    commissions: {
      title: "Salesman commission", singular: "Commission", group: "People", store: "commissions",
      description: "Commission earned by salesmen on their sales.",
      searchFields: ["salesman", "period"],
      columns: [{ key: "salesman", label: "Salesman" }, { key: "period", label: "Period" },
        { key: "amount", label: "Amount", num: true, render: function (r) { return money(r.amount); } }],
      fields: [
        { key: "salesman", label: "Salesman", required: true },
        { key: "period", label: "Period (YYYY-MM)", required: true, placeholder: "2025-01", pattern: /^\d{4}-\d{2}$/, patternMsg: "Use YYYY-MM." },
        { key: "amount", label: "Amount", type: "money", required: true, min: 0 }
      ]
    },

    purchases: {
      title: "Purchases", singular: "Purchase", group: "Stock & Purchases", store: "purchases",
      description: "Stock bought from suppliers. Cancelling keeps the record and reverses stock.",
      cancelLabel: "Cancel purchase", searchFields: ["ref", "supplierName"],
      columns: [{ key: "ref", label: "Ref" }, { key: "date", label: "Date" }, { key: "supplierName", label: "Supplier" },
        { key: "total", label: "Total", num: true, render: function (r) { return money(r.total); } }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "ref", label: "Reference", required: true },
        { key: "date", label: "Date", type: "date", required: true, default: Data.today() },
        { key: "supplierName", label: "Supplier", required: true },
        { key: "total", label: "Total cost", type: "money", required: true, min: 0 }
      ],
      readOnlyAfterCreate: true
    },

    adjustments: {
      title: "Stock adjustments", singular: "Adjustment", group: "Stock & Purchases", store: "adjustments",
      description: "Correct stock for damage, loss or count differences. Records are never erased.",
      cancelLabel: "Reverse adjustment", searchFields: ["productName", "reason"],
      columns: [{ key: "date", label: "Date" }, { key: "productName", label: "Product" },
        { key: "qty", label: "Qty", num: true }, { key: "reason", label: "Reason" }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "date", label: "Date", type: "date", required: true, default: Data.today() },
        { key: "productId", label: "Product", type: "select", required: true, options: opts("products") },
        { key: "qty", label: "Qty change (+ in, - out)", type: "number", required: true, step: "1" },
        { key: "reason", label: "Reason", required: true }
      ],
      beforeSave: function (d) {
        if (!d.qty) throw new Error("Qty cannot be zero.");
        var p = Data.products.get(d.productId);
        if (!p) throw new Error("Choose a product.");
        if (p.stock + d.qty < 0) throw new Error("Stock would go below zero.");
        Data.products.update(p.id, { stock: p.stock + d.qty });
        d.productName = p.name;
        d.status = "active";
        return d;
      }
    },

    sales: {
      title: "Sales", singular: "Sale", group: "Sales", store: "sales",
      description: "Completed sales. Use the Point of Sale screen to make new sales.",
      cancelLabel: "Reverse sale", searchFields: ["ref", "customerName", "cashier"],
      columns: [{ key: "ref", label: "Invoice" }, { key: "date", label: "Date" }, { key: "customerName", label: "Customer" },
        { key: "total", label: "Total", num: true, render: function (r) { return money(r.total); } }, { key: "method", label: "Method" }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "ref", label: "Invoice", required: true },
        { key: "date", label: "Date", type: "date", required: true },
        { key: "customerName", label: "Customer", required: true },
        { key: "total", label: "Total", type: "money", required: true, min: 0 },
        { key: "method", label: "Payment method", required: true, placeholder: "cash" }
      ],
      noCreate: true
    },

    returns: {
      title: "Sales returns", singular: "Return", group: "Sales", store: "returns",
      description: "Goods brought back by customers. Stock is put back when you save.",
      cancelLabel: "Reverse return", searchFields: ["ref", "customerName"],
      columns: [{ key: "ref", label: "Ref" }, { key: "date", label: "Date" }, { key: "customerName", label: "Customer" },
        { key: "total", label: "Refund", num: true, render: function (r) { return money(r.total); } }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "ref", label: "Return ref", required: true },
        { key: "date", label: "Date", type: "date", required: true, default: Data.today() },
        { key: "customerName", label: "Customer", required: true },
        { key: "total", label: "Refund amount", type: "money", required: true, min: 0 },
        { key: "reason", label: "Reason", required: true }
      ]
    },

    heldBills: {
      title: "Held bills", singular: "Held bill", group: "Sales", store: "heldBills",
      description: "Bills parked on the counter for a customer who will come back. Resume them on the POS screen.",
      searchFields: ["ref", "customerName"],
      columns: [{ key: "ref", label: "Ref" }, { key: "customerName", label: "Customer" },
        { key: "total", label: "Total", num: true, render: function (r) { return money(r.total); } }, { key: "createdAt", label: "Held at", render: function (r) { return new Date(r.createdAt).toLocaleString(); } }],
      fields: [
        { key: "ref", label: "Ref", required: true },
        { key: "customerName", label: "Customer", default: "Walk-in" },
        { key: "total", label: "Total", type: "money", min: 0, default: 0 },
        { key: "note", label: "Note", type: "textarea" }
      ]
    },

    discounts: {
      title: "Discounts & offers", singular: "Discount", group: "Sales", store: "discounts",
      description: "Percentage offers you can apply at the counter.",
      searchFields: ["name"],
      columns: [{ key: "name", label: "Name" }, { key: "percent", label: "Percent", num: true, render: function (r) { return r.percent + "%"; } },
        { key: "active", label: "Active", noSort: true, render: function (r) { return r.active ? UI.badge("active") : UI.badge("cancelled"); } }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "percent", label: "Percent off", type: "number", required: true, min: 0, step: "0.5" },
        { key: "active", label: "Active", type: "checkbox", default: true, hint: "Offer is on" }
      ]
    },

    creditLedger: {
      title: "Credit (udhaar) ledger", singular: "Ledger entry", group: "Sales", store: "creditLedger",
      description: "Money customers owe you. Credit adds debt; payment reduces it. Entries are never erased.",
      cancelLabel: "Reverse entry", searchFields: ["customerName", "note"],
      columns: [{ key: "date", label: "Date" }, { key: "customerName", label: "Customer" }, { key: "type", label: "Type" },
        { key: "amount", label: "Amount", num: true, render: function (r) { return money(r.amount); } }, { key: "note", label: "Note" }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "date", label: "Date", type: "date", required: true, default: Data.today() },
        { key: "customerId", label: "Customer", type: "select", required: true, options: opts("customers") },
        { key: "type", label: "Type", type: "select", required: true, options: function () {
          return [{ value: "credit", label: "Credit (customer owes more)" }, { value: "payment", label: "Payment (customer pays back)" }]; } },
        { key: "amount", label: "Amount", type: "money", required: true, min: 0.01, step: "0.01" },
        { key: "note", label: "Note", type: "textarea" }
      ],
      beforeSave: function (d) {
        var c = Data.customers.get(d.customerId);
        if (!c) throw new Error("Choose a customer.");
        d.customerName = c.name;
        d.status = "active";
        return d;
      }
    },

    shifts: {
      title: "Cash register & shifts", singular: "Shift", group: "Money", store: "shifts",
      description: "Each cashier opens a shift with opening cash and closes it with the counted cash. Use the Cash page for the full view.",
      cancelLabel: "Reverse shift", searchFields: ["cashier", "date"],
      columns: [{ key: "date", label: "Date" }, { key: "cashier", label: "Cashier" },
        { key: "opening", label: "Opening", num: true, render: function (r) { return money(r.opening); } },
        { key: "closing", label: "Counted", num: true, render: function (r) { return money(r.closing); } },
        { key: "expected", label: "Expected", num: true, render: function (r) { return money(r.expected); } },
        { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "date", label: "Date", type: "date", required: true, default: Data.today() },
        { key: "cashier", label: "Cashier", required: true },
        { key: "opening", label: "Opening cash", type: "money", required: true, min: 0 },
        { key: "closing", label: "Counted cash", type: "money", min: 0 },
        { key: "expected", label: "Expected cash", type: "money", min: 0, default: 0 }
      ]
    },

    expenses: {
      title: "Expenses", singular: "Expense", group: "Money", store: "expenses",
      description: "Money spent running the shop. Cancelling keeps the record for the audit trail.",
      cancelLabel: "Cancel expense", searchFields: ["title", "category"],
      columns: [{ key: "date", label: "Date" }, { key: "title", label: "Title" }, { key: "category", label: "Category" },
        { key: "amount", label: "Amount", num: true, render: function (r) { return money(r.amount); } }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "date", label: "Date", type: "date", required: true, default: Data.today() },
        { key: "title", label: "Title", required: true },
        { key: "category", label: "Category", placeholder: "Utilities" },
        { key: "amount", label: "Amount", type: "money", required: true, min: 0.01, step: "0.01" }
      ]
    },

    taxRates: {
      title: "Tax rates", singular: "Tax rate", group: "Money", store: "taxRates",
      description: "Tax percentages applied to products.",
      searchFields: ["name"],
      columns: [{ key: "name", label: "Name" }, { key: "percent", label: "Percent", num: true, render: function (r) { return r.percent + "%"; } }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "percent", label: "Percent", type: "number", required: true, min: 0, step: "0.1" }
      ]
    },

    branches: {
      title: "Branches", singular: "Branch", group: "Business", store: "branches",
      description: "Your shop locations.",
      searchFields: ["name", "address"],
      columns: [{ key: "name", label: "Name" }, { key: "address", label: "Address" }, { key: "phone", label: "Phone" }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "address", label: "Address", type: "textarea" },
        { key: "phone", label: "Phone" }
      ]
    },

    notifications: {
      title: "Notifications", singular: "Notification", group: "Business", store: "notifications",
      description: "Alerts such as low stock. Mark as read when handled.",
      searchFields: ["title", "body"],
      filters: [
        { key: "unread", label: "Unread", fn: function (r) { return !r.read; } }
      ],
      columns: [{ key: "title", label: "Title" }, { key: "body", label: "Details" },
        { key: "read", label: "Read", noSort: true, render: function (r) { return r.read ? "Yes" : '<span class="badge warn">New</span>'; } }],
      fields: [
        { key: "title", label: "Title", required: true },
        { key: "body", label: "Details", type: "textarea" },
        { key: "read", label: "Read", type: "checkbox", default: false, hint: "Mark as read" }
      ],
      noDelete: false
    },

    auditLog: {
      title: "Audit log", singular: "Log entry", group: "Business", store: "auditLog",
      description: "Automatic, read-only history of who did what. Cannot be edited or deleted.",
      readOnly: true, noCreate: true, noEdit: true, noDelete: true,
      searchFields: ["action", "entity", "user", "detail"],
      defaultSort: "at",
      columns: [
        { key: "at", label: "When", render: function (r) { return new Date(r.at).toLocaleString(); } },
        { key: "user", label: "User" }, { key: "action", label: "Action" },
        { key: "entity", label: "Entity" }, { key: "detail", label: "Detail" }
      ],
      fields: [
        { key: "at", label: "When", render: function (r) { return new Date(r.at).toLocaleString(); } },
        { key: "user", label: "User" }, { key: "action", label: "Action" },
        { key: "entity", label: "Entity" }, { key: "entityId", label: "Record ID" }, { key: "detail", label: "Detail" }
      ]
    },

    contactMessages: {
      title: "Contact messages", singular: "Message", group: "Business", store: "contactMessages",
      description: "Messages from the public Contact Us form.",
      searchFields: ["name", "email", "message"],
      columns: [{ key: "name", label: "Name" }, { key: "email", label: "Email" },
        { key: "message", label: "Message", render: function (r) { return UI.esc((r.message || "").slice(0, 60)); } }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "message", label: "Message", type: "textarea", required: true }
      ]
    },

    tenants: {
      title: "Tenants", singular: "Tenant", group: "SaaS", store: "tenants",
      description: "Shops that use this SaaS. Each tenant has their own data in the real product.",
      searchFields: ["shopName", "owner", "email"],
      columns: [{ key: "shopName", label: "Shop" }, { key: "owner", label: "Owner" }, { key: "email", label: "Email" }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "shopName", label: "Shop name", required: true },
        { key: "owner", label: "Owner", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "planId", label: "Plan", type: "select", options: opts("plans") },
        { key: "status", label: "Status", type: "select", required: true, options: function () {
          return [{ value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }]; } }
      ]
    },

    plans: {
      title: "Plans", singular: "Plan", group: "SaaS", store: "plans",
      description: "Subscription plans. Standard is PKR 6,000 per month.",
      searchFields: ["name", "features"],
      columns: [{ key: "name", label: "Plan" }, { key: "priceMonthly", label: "Per month", num: true, render: function (r) { return money(r.priceMonthly); } }, { key: "features", label: "Features" }],
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "priceMonthly", label: "Price per month (PKR)", type: "money", required: true, min: 0 },
        { key: "features", label: "Features", type: "textarea" }
      ]
    },

    subscriptions: {
      title: "Subscriptions", singular: "Subscription", group: "SaaS", store: "subscriptions",
      description: "Which tenant is on which plan and until when. Cancelling keeps the history.",
      cancelLabel: "Cancel subscription", searchFields: ["tenantName"],
      columns: [{ key: "tenantName", label: "Tenant" }, { key: "startDate", label: "Start" }, { key: "endDate", label: "End" }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "tenantId", label: "Tenant", type: "select", required: true, options: opts("tenants", "shopName") },
        { key: "planId", label: "Plan", type: "select", required: true, options: opts("plans") },
        { key: "startDate", label: "Start date", type: "date", required: true, default: Data.today() },
        { key: "endDate", label: "End date", type: "date", required: true }
      ],
      beforeSave: function (d) {
        var t = Data.tenants.get(d.tenantId); if (!t) throw new Error("Choose a tenant.");
        d.tenantName = t.shopName; d.status = "active";
        return d;
      }
    },

    subscriptionPayments: {
      title: "Subscription payments", singular: "Payment", group: "SaaS", store: "subscriptionPayments",
      description: "Payments made by tenants. Reverse a payment with a reason; never erased.",
      cancelLabel: "Reverse payment", searchFields: ["ref", "method"],
      columns: [{ key: "ref", label: "Ref" }, { key: "date", label: "Date" },
        { key: "amount", label: "Amount", num: true, render: function (r) { return money(r.amount); } },
        { key: "method", label: "Method" }, { key: "status", label: "Status", noSort: true, render: stat }],
      fields: [
        { key: "ref", label: "Reference", required: true },
        { key: "tenantId", label: "Tenant", type: "select", required: true, options: opts("tenants", "shopName") },
        { key: "amount", label: "Amount (PKR)", type: "money", required: true, min: 0 },
        { key: "date", label: "Date", type: "date", required: true, default: Data.today() },
        { key: "method", label: "Method", required: true, placeholder: "bank transfer" }
      ]
    }
  };

  global.MODULES = MOD;
})(window);