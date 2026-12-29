/* ==========================================================
   pos.js : Point of Sale counter.
   - Add products to the cart (stock is checked)
   - Discount, tax, payment method, optional customer
   - Hold a bill and resume it later
   - Saving a sale reduces stock and records cash in the drawer
   ========================================================== */
(function (global) {
  "use strict";

  var cart = [];
  var E = UI.esc;

  function totals(discountPct) {
    var subtotal = cart.reduce(function (s, l) { return s + l.price * l.qty; }, 0);
    var discount = subtotal * ((Number(discountPct) || 0) / 100);
    var taxable = subtotal - discount;
    var tax = cart.reduce(function (s, l) {
      var p = Data.products.get(l.productId);
      var rate = 0;
      if (p && p.taxId) { var t = Data.taxRates.get(p.taxId); rate = t ? t.percent : 0; }
      return s + (l.price * l.qty) * (1 - (Number(discountPct) || 0) / 100) * (rate / 100);
    }, 0);
    return { subtotal: subtotal, discount: discount, tax: tax, total: taxable + tax };
  }

  function render() {
    var s = Auth.require(); if (!s) return;
    var products = Data.products.list();
    var customers = Data.customers.list();
    var disc = Data.discounts.list().filter(function (d) { return d.active; });

    var grid = products.map(function (p) {
      var out = p.stock <= 0;
      return '<button class="product-tile" data-add="' + E(p.id) + '"' + (out ? " disabled" : "") + ">" +
        "<strong>" + E(p.name) + "</strong><br><span class=\"hint\">" + UI.money(p.price) + "</span><br>" +
        '<span class="badge ' + (out ? "bad" : p.stock <= p.reorderLevel ? "warn" : "ok") + '">' + (out ? "Out of stock" : "Stock " + p.stock) + "</span></button>";
    }).join("") || '<div class="empty">No products yet. Add products first.</div>';

    var lines = cart.length ? cart.map(function (l, i) {
      return "<tr><td>" + E(l.name) + "</td>" +
        '<td><label class="sr-only" for="q' + i + '">Qty</label><input id="q' + i + '" type="number" min="1" value="' + l.qty + '" data-qty="' + i + '"></td>' +
        '<td class="num">' + UI.money(l.price * l.qty) + '</td>' +
        '<td><button class="btn btn-outline btn-sm" data-remove="' + i + '">Remove</button></td></tr>';
    }).join("") : '<tr><td colspan="4"><div class="empty">Cart is empty. Tap a product to add it.</div></td></tr>';

    var discPct = Number(document.getElementById("discSel") ? document.getElementById("discSel").value : 0) || 0;
    var t = totals(discPct);

    document.getElementById("app-root").innerHTML = "";
    UI.renderShell("pos.html", "Point of Sale");
    var main = document.getElementById("main");
    main.innerHTML =
      '<h1>Point of Sale</h1><p class="hint">Cashier: ' + E(s.name) + ". Stock is updated when you complete the sale.</p>" +
      '<div id="notice" aria-live="polite"></div>' +
      '<div class="pos">' +
      '<section class="card" aria-labelledby="pTitle"><h2 id="pTitle">Products</h2><div class="product-grid">' + grid + "</div></section>" +
      '<section class="card" aria-labelledby="cTitle"><h2 id="cTitle">Current bill</h2>' +
      '<div class="table-wrap"><table class="cart-table"><thead><tr><th>Item</th><th>Qty</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + lines + "</tbody></table></div>" +
      '<div class="form-row" style="margin-top:.8rem">' +
      '<div class="field"><label for="custSel">Customer</label><select id="custSel"><option value="">Walk-in</option>' +
      customers.map(function (c) { return '<option value="' + E(c.id) + '">' + E(c.name) + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label for="discSel">Discount</label><select id="discSel"><option value="0">None</option>' +
      disc.map(function (d) { return '<option value="' + d.percent + '"' + (d.percent === discPct ? " selected" : "") + ">" + E(d.name) + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label for="payM">Payment</label><select id="payM"><option value="cash">Cash</option><option value="card">Card</option><option value="credit">Credit (udhaar)</option></select></div>' +
      '<div class="field"><label for="paid">Cash received</label><input id="paid" type="number" min="0" step="0.01" placeholder="0"></div>' +
      "</div>" +
      '<div class="totals"><div><span>Subtotal</span><span>' + UI.money(t.subtotal) + "</span></div>" +
      '<div><span>Discount</span><span>- ' + UI.money(t.discount) + "</span></div>" +
      '<div><span>Tax</span><span>' + UI.money(t.tax) + "</span></div>" +
      '<div class="grand"><span>Total</span><span>' + UI.money(t.total) + "</span></div></div>" +
      '<div class="toolbar" style="margin-top:.8rem">' +
      '<button class="btn" id="chk"' + (cart.length ? "" : " disabled") + ">Complete sale</button>" +
      '<button class="btn btn-outline" id="hold"' + (cart.length ? "" : " disabled") + ">Hold bill</button>' +
      '<button class="btn btn-outline" id="resume">Resume held bill</button>' +
      '<button class="btn btn-danger" id="clear"' + (cart.length ? "" : " disabled") + ">Clear</button>" +
      "</div></section></div>";

    bind(t);
  }

  function bind(t) {
    var main = document.getElementById("main");
    main.querySelectorAll("[data-add]").forEach(function (b) {
      b.addEventListener("click", function () { addToCart(b.getAttribute("data-add")); });
    });
    main.querySelectorAll("[data-qty]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var i = Number(inp.getAttribute("data-qty"));
        var want = Math.floor(Number(inp.value));
        var p = Data.products.get(cart[i].productId);
        if (!want || want < 1) { UI.toast("Quantity must be 1 or more.", "error"); return render(); }
        if (p && want > p.stock) { UI.toast("Only " + p.stock + " in stock.", "error"); return render(); }
        cart[i].qty = want; render();
      });
    });
    main.querySelectorAll("[data-remove]").forEach(function (b) {
      b.addEventListener("click", function () { cart.splice(Number(b.getAttribute("data-remove")), 1); render(); });
    });
    main.querySelector("#discSel").addEventListener("change", render);
    main.querySelector("#clear").addEventListener("click", function () { cart = []; render(); });
    main.querySelector("#hold").addEventListener("click", holdBill);
    main.querySelector("#resume").addEventListener("click", resumeBill);
    main.querySelector("#chk").addEventListener("click", function () { checkout(t); });
  }

  function addToCart(pid) {
    var p = Data.products.get(pid);
    if (!p) return;
    var line = cart.find(function (l) { return l.productId === pid; });
    var nextQty = (line ? line.qty : 0) + 1;
    if (nextQty > p.stock) { UI.toast("Not enough stock for " + p.name, "error"); return; }
    if (line) line.qty = nextQty;
    else cart.push({ productId: p.id, name: p.name, price: p.price, qty: 1 });
    render();
  }

  function notice(msg, type) {
    var n = document.getElementById("notice");
    if (n) n.innerHTML = '<div class="card">' + E(msg) + "</div>";
    UI.toast(msg, type === "error" ? "error" : "success");
  }

  function checkout(t) {
    var custId = document.getElementById("custSel").value;
    var method = document.getElementById("payM").value;
    var paidIn = Number(document.getElementById("paid").value) || 0;
    var discPct = Number(document.getElementById("discSel").value) || 0;
    var cust = custId ? Data.customers.get(custId) : null;
    var total = t.total;

    if (method === "credit") {
      if (!cust) return notice("Credit sales need a named customer.", "error");
      var owed = creditBalance(cust.id);
      if (owed + total > cust.creditLimit) return notice("This sale goes over the credit limit for " + cust.name + ".", "error");
    }
    var paid = method === "credit" ? 0 : (paidIn || total);
    if (method === "cash" && paid < total) return notice("Cash received is less than the total.", "error");

    /* Re-check stock right before saving */
    for (var i = 0; i < cart.length; i++) {
      var p = Data.products.get(cart[i].productId);
      if (!p || p.stock < cart[i].qty) return notice("Stock changed for " + cart[i].name + ". Please update the cart.", "error");
    }

    var ref = "INV-" + String(Data.sales.list().length + 1).padStart(4, "0");
    var sale = Data.sales.create({
      ref: ref, date: Data.today(), customerId: cust ? cust.id : "",
      customerName: cust ? cust.name : "Walk-in", cashier: Data.session.get().name,
      items: cart.map(function (l) { return { productId: l.productId, name: l.name, qty: l.qty, price: l.price, lineTotal: l.price * l.qty }; }),
      subtotal: round(t.subtotal), discount: round(t.discount), tax: round(t.tax), total: round(total),
      paid: round(paid), method: method, status: "active", discountPct: discPct
    });

    /* Reduce stock for each line */
    cart.forEach(function (l) {
      var p = Data.products.get(l.productId);
      Data.products.update(p.id, { stock: p.stock - l.qty });
    });
    /* Loyalty: 1 point per 100 PKR */
    if (cust) {
      Data.customers.update(cust.id, { points: (cust.points || 0) + Math.floor(total / 100) });
    }
    /* Credit ledger entry */
    if (method === "credit" && cust) {
      Data.creditLedger.create({ date: Data.today(), customerId: cust.id, customerName: cust.name, type: "credit", amount: round(total), note: "Sale " + ref, status: "active" });
    }
    cart = [];
    UI.toast("Sale " + sale.ref + " saved.", "success");
    render();
  }

  function creditBalance(customerId) {
    return Data.creditLedger.list(function (r) { return r.customerId === customerId && r.status === "active"; })
      .reduce(function (s, r) { return s + (r.type === "credit" ? r.amount : -r.amount); }, 0);
  }

  function round(n) { return Math.round(n * 100) / 100; }

  function holdBill() {
    if (!cart.length) return;
    var ref = "HOLD-" + Date.now().toString(36).slice(-5).toUpperCase();
    var custId = document.getElementById("custSel").value;
    var cust = custId ? Data.customers.get(custId) : null;
    var t = totals(0);
    Data.heldBills.create({
      ref: ref, customerName: cust ? cust.name : "Walk-in", total: round(t.total),
      items: cart.slice(), note: ""
    });
    cart = [];
    UI.toast("Bill held as " + ref, "success");
    render();
  }

  function resumeBill() {
    var held = Data.heldBills.list();
    if (!held.length) return UI.toast("No held bills.", "error");
    var h = held[0];
    cart = (h.items || []).slice();
    Data.heldBills.remove(h.id);
    UI.toast("Resumed " + h.ref, "success");
    render();
  }

  function init() {
    Auth.require();
    UI.renderShell("pos.html", "Point of Sale");
    render();
  }

  global.POS = { init: init };
})(window);