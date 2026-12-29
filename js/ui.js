/* Shared UI helpers: sidebar, header, toast, modal, escaping, formatting */
(function (global) {
  "use strict";

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) {
    return "PKR " + (Number(n) || 0).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  var NAV = [
    { group: "Overview", items: [
      ["dashboard.html", "Dashboard"],
      ["pos.html", "Point of Sale"]
    ]},
    { group: "Catalog", items: [
      ["module.html?m=products", "Products"],
      ["module.html?m=categories", "Categories"],
      ["module.html?m=brands", "Brands"],
      ["module.html?m=units", "Units"],
      ["labels.html", "Barcode labels"]
    ]},
    { group: "People", items: [
      ["module.html?m=customers", "Customers"],
      ["module.html?m=suppliers", "Suppliers"],
      ["module.html?m=users", "Users & roles"],
      ["module.html?m=commissions", "Salesman commission"]
    ]},
    { group: "Stock & Purchases", items: [
      ["module.html?m=purchases", "Purchases"],
      ["module.html?m=adjustments", "Stock adjustments"]
    ]},
    { group: "Sales", items: [
      ["module.html?m=sales", "Sales"],
      ["module.html?m=heldBills", "Held bills"],
      ["module.html?m=returns", "Sales returns"],
      ["module.html?m=discounts", "Discounts & offers"],
      ["module.html?m=creditLedger", "Credit (udhaar) ledger"]
    ]},
    { group: "Money", items: [
      ["cash.html", "Cash register & shifts"],
      ["module.html?m=expenses", "Expenses"],
      ["module.html?m=taxRates", "Tax rates"],
      ["reports.html", "Reports"]
    ]},
    { group: "Business", items: [
      ["module.html?m=branches", "Branches"],
      ["settings.html", "Settings"],
      ["module.html?m=notifications", "Notifications"],
      ["module.html?m=auditLog", "Audit log"],
      ["module.html?m=contactMessages", "Contact messages"]
    ]},
    { group: "SaaS", items: [
      ["saas-tenant.html", "Tenant dashboard"],
      ["saas-admin.html", "Super admin"],
      ["module.html?m=tenants", "Tenants"],
      ["module.html?m=plans", "Plans"],
      ["module.html?m=subscriptions", "Subscriptions"],
      ["module.html?m=subscriptionPayments", "Subscription payments"]
    ]}
  ];

  function renderShell(activeHref, title) {
    var s = Auth.require();
    if (!s) return;
    var current = location.pathname.split("/").pop() || "dashboard.html";
    var nav = NAV.map(function (g) {
      var links = g.items.map(function (it) {
        var isActive = it[0] === activeHref || (current + location.search) === it[0];
        return '<a href="' + it[0] + '"' + (isActive ? ' class="active" aria-current="page"' : "") + ">" + esc(it[1]) + "</a>";
      }).join("");
      return '<div class="nav-group"><h4>' + esc(g.group) + "</h4>" + links + "</div>";
    }).join("");

    var html =
      '<div class="app">' +
      '<a class="skip-link" href="#main">Skip to content</a>' +
      '<aside class="sidebar" id="sidebar" aria-label="Main navigation">' +
      '<a class="brand" href="dashboard.html">CodeFaiz POS</a>' + nav +
      '<div class="nav-group"><a href="do-you-want-dynamic.html">Do you want to make this DYNAMIC?</a></div>' +
      "</aside>" +
      '<div class="main">' +
      '<header class="topbar">' +
      '<div style="display:flex;gap:.6rem;align-items:center">' +
      '<button class="btn btn-outline menu-toggle" id="menuToggle" aria-controls="sidebar" aria-expanded="false">Menu</button>' +
      '<strong>' + esc(title || "") + "</strong></div>" +
      '<div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap">' +
      '<a class="btn btn-accent btn-sm" href="do-you-want-dynamic.html">Do you want to make this DYNAMIC?</a>' +
      '<span class="who">' + esc(s.name) + " · " + esc(s.role) + "</span>" +
      '<button class="btn btn-outline btn-sm" id="logoutBtn">Logout</button>' +
      "</div></header>" +
      '<main class="content" id="main" tabindex="-1"></main>' +
      '</div></div>' +
      '<div class="toasts" id="toasts" aria-live="polite"></div>';

    document.getElementById("app-root").innerHTML = html;
    document.getElementById("logoutBtn").addEventListener("click", Auth.logout);
    var toggle = document.getElementById("menuToggle");
    toggle.addEventListener("click", function () {
      var sb = document.getElementById("sidebar");
      sb.classList.toggle("open");
      toggle.setAttribute("aria-expanded", sb.classList.contains("open") ? "true" : "false");
    });
  }

  function toast(msg, type) {
    var box = document.getElementById("toasts");
    if (!box) return;
    var el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 3500);
  }

  /* Modal returns a promise-like via callbacks. */
  function modal(opts) {
    var back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle">' +
      '<h2 id="mTitle">' + esc(opts.title) + "</h2>" +
      '<div id="mBody">' + (opts.body || "") + "</div>" +
      '<div class="actions">' + (opts.actions || "") + "</div></div>";
    document.body.appendChild(back);
    var first = back.querySelector("input, select, textarea, button");
    if (first) first.focus();
    function close() { back.remove(); }
    back.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    return { el: back, close: close, body: back.querySelector("#mBody") };
  }

  function confirmDialog(title, text, okLabel, onOk) {
    var m = modal({
      title: title,
      body: "<p>" + esc(text) + "</p>",
      actions: '<button class="btn btn-outline" data-x="cancel">Cancel</button>' +
               '<button class="btn btn-danger" data-x="ok">' + esc(okLabel || "Confirm") + "</button>"
    });
    m.el.querySelector('[data-x="cancel"]').addEventListener("click", m.close);
    m.el.querySelector('[data-x="ok"]').addEventListener("click", function () { m.close(); onOk(); });
  }

  function reasonDialog(title, text, okLabel, onOk) {
    var m = modal({
      title: title,
      body: "<p>" + esc(text) + '</p><div class="field"><label for="rsn">Reason (required)</label>' +
            '<textarea id="rsn" rows="3"></textarea><div class="error" id="rsnErr"></div></div>',
      actions: '<button class="btn btn-outline" data-x="cancel">Back</button>' +
               '<button class="btn btn-danger" data-x="ok">' + esc(okLabel) + "</button>"
    });
    m.el.querySelector('[data-x="cancel"]').addEventListener("click", m.close);
    m.el.querySelector('[data-x="ok"]').addEventListener("click", function () {
      var v = m.el.querySelector("#rsn").value.trim();
      if (!v) { m.el.querySelector("#rsnErr").textContent = "Please write a reason."; return; }
      m.close(); onOk(v);
    });
  }

  function badge(status) {
    var cls = "";
    if (status === "active" || status === "paid" || status === "open") cls = "ok";
    else if (status === "cancelled" || status === "reversed" || status === "overdue") cls = "bad";
    else if (status === "pending" || status === "held") cls = "warn";
    return '<span class="badge ' + cls + '">' + esc(status || "") + "</span>";
  }

  global.UI = {
    esc: esc, money: money, renderShell: renderShell, toast: toast,
    modal: modal, confirmDialog: confirmDialog, reasonDialog: reasonDialog, badge: badge
  };
})(window);