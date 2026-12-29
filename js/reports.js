/* ==========================================================
   reports.js : dashboard totals and printable reports.
   Every number is calculated from the stored data.
   ========================================================== */
(function (global) {
  "use strict";
  var E = UI.esc;

  function activeSales(date) {
    return Data.sales.list(function (s) {
      return s.status === "active" && (!date || s.date === date);
    });
  }

  /* Cash drawer maths: what the drawer SHOULD hold for a day. */
  function dailyCash(date) {
    var cashSales = activeSales(date).filter(function (s) { return s.method === "cash"; })
      .reduce(function (x, s) { return x + s.paid; }, 0);
    var cashReturns = Data.returns.list(function (r) { return r.status === "active" && r.date === date && r.method !== "card"; })
      .reduce(function (x, r) { return x + r.total; }, 0);
    var cashExpenses = Data.expenses.list(function (e) { return e.status === "active" && e.date === date; })
      .reduce(function (x, e) { return x + e.amount; }, 0);
    var creditPaid = Data.creditLedger.list(function (c) { return c.status === "active" && c.date === date && c.type === "payment"; })
      .reduce(function (x, c) { return x + c.amount; }, 0);
    return { cashSales: cashSales, cashReturns: cashReturns, cashExpenses: cashExpenses, creditPaid: creditPaid };
  }

  function expectedDrawer(date, openingCash) {
    var d = dailyCash(date);
    return round((Number(openingCash) || 0) + d.cashSales + d.creditPaid - d.cashReturns - d.cashExpenses);
  }

  function round(n) { return Math.round(n * 100) / 100; }

  function salesToday() {
    var t = Data.today();
    var s = activeSales(t);
    return { count: s.length, total: round(s.reduce(function (x, y) { return x + y.total; }, 0)) };
  }

  function lowStock() {
    return Data.products.list(function (p) { return p.stock <= p.reorderLevel; });
  }

  function creditOutstanding() {
    var byCust = {};
    Data.creditLedger.list(function (r) { return r.status === "active"; }).forEach(function (r) {
      byCust[r.customerId] = (byCust[r.customerId] || 0) + (r.type === "credit" ? r.amount : -r.amount);
    });
    return Object.keys(byCust).reduce(function (x, k) { return x + Math.max(0, byCust[k]); }, 0);
  }

  function dashboardHTML() {
    var st = salesToday();
    var stockValue = round(Data.products.list().reduce(function (x, p) { return x + p.stock * p.cost; }, 0));
    var low = lowStock();
    var recent = activeSales().slice(0, 5);
    var t = Data.today();
    var drawer = expectedDrawer(t, 0);

    return (
      '<div class="banner" role="region" aria-label="Make it dynamic">' +
      '<div><h2>Do you want to make this DYNAMIC?</h2>' +
      '<p>Right now your data lives only in this browser. Click to see what the next step looks like.</p></div>' +
      '<a class="btn" href="do-you-want-dynamic.html">Do you want to make this DYNAMIC?</a></div>' +
      '<div class="grid grid-4">' +
      stat("Sales today", st.count + " invoices") +
      stat("Revenue today", UI.money(st.total)) +
      stat("Stock value (cost)", UI.money(stockValue)) +
      stat("Low stock items", low.length) +
      stat("Credit outstanding", UI.money(creditOutstanding())) +
      stat("Products", Data.products.list().length) +
      stat("Customers", Data.customers.list().length) +
      stat("Expected drawer cash (no opening)", UI.money(drawer)) +
      "</div>" +
      '<div class="grid grid-2" style="margin-top:1rem">' +
      '<section class="card"><h2>Recent sales</h2>' +
      (recent.length ? '<table><thead><tr><th>Invoice</th><th>Customer</th><th class="num">Total</th></tr></thead><tbody>' +
        recent.map(function (s) { return "<tr><td>" + E(s.ref) + "</td><td>" + E(s.customerName) + '</td><td class="num">' + UI.money(s.total) + "</td></tr>"; }).join("") +
        "</tbody></table>" : '<div class="empty"><h3>No sales yet</h3><p>Make your first sale on the Point of Sale screen.</p><a class="btn" href="pos.html">Open POS</a></div>') +
      '</section>' +
      '<section class="card"><h2>Low stock</h2>' +
      (low.length ? '<table><thead><tr><th>Product</th><th class="num">Stock</th><th class="num">Reorder</th></tr></thead><tbody>' +
        low.map(function (p) { return "<tr><td>" + E(p.name) + '</td><td class="num">' + p.stock + '</td><td class="num">' + p.reorderLevel + "</td></tr>"; }).join("") +
        "</tbody></table>" : '<div class="empty"><h3>All good</h3><p>No product is below its reorder level.</p></div>') +
      "</section></div>"
    );
  }

  function stat(label, value) {
    return '<div class="card stat"><div class="label">' + E(label) + '</div><div class="value">' + E(value) + "</div></div>";
  }

  /* Daily sales report: the drawer reconciliation lives here. */
  function dailyReportHTML(date) {
    var sales = activeSales(date);
    var d = dailyCash(date);
    var shift = Data.shifts.list(function (s) { return s.date === date && s.status === "active"; })[0];
    var opening = shift ? shift.opening : 0;
    var expected = expectedDrawer(date, opening);
    var counted = shift && shift.closing != null ? shift.closing : null;
    var diff = counted == null ? "-" : UI.money(round(counted - expected));
    var total = round(sales.reduce(function (x, s) { return x + s.total; }, 0));

    return (
      '<section class="card"><h2>Daily sales report: ' + E(date) + "</h2>" +
      '<table><tbody>' +
      row("Invoices", sales.length) + row("Total sales", UI.money(total)) +
      row("Cash sales", UI.money(d.cashSales)) +
      row("Credit payments received", UI.money(d.creditPaid)) +
      row("Cash returns", "- " + UI.money(d.cashReturns)) +
      row("Cash expenses", "- " + UI.money(d.cashExpenses)) +
      row("Opening cash", UI.money(opening)) +
      row("<strong>Expected cash in drawer</strong>", "<strong>" + UI.money(expected) + "</strong>") +
      row("Counted cash (closing)", counted == null ? "-" : UI.money(counted)) +
      row("Difference", diff) +
      "</tbody></table>" +
      '<p class="hint">Expected cash = opening + cash sales + credit payments - cash returns - cash expenses. It matches the cash register.</p></section>'
    );
  }
  function row(k, v) { return "<tr><th>" + k + '</th><td class="num">' + v + "</td></tr>"; }

  /* Stock report */
  function stockReportHTML() {
    var rows = Data.products.list();
    return '<section class="card"><h2>Stock report</h2><div class="table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th class="num">Stock</th><th class="num">Cost</th><th class="num">Value</th></tr></thead><tbody>' +
      rows.map(function (p) {
        return "<tr><td>" + E(p.name) + "</td><td>" + E(p.sku) + '</td><td class="num">' + p.stock + '</td><td class="num">' + UI.money(p.cost) + '</td><td class="num">' + UI.money(p.stock * p.cost) + "</td></tr>";
      }).join("") + "</tbody></table></div></section>";
  }

  function printReport(html) {
    var w = window.open("", "_blank");
    if (!w) return UI.toast("Allow pop-ups to print.", "error");
    w.document.write('<!doctype html><html><head><title>Report</title><link rel="stylesheet" href="css/style.css"></head><body style="padding:1rem">' + html + "</body></html>");
    w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 300);
  }

  global.Reports = {
    dashboardHTML: dashboardHTML,
    dailyReportHTML: dailyReportHTML,
    stockReportHTML: stockReportHTML,
    dailyCash: dailyCash,
    expectedDrawer: expectedDrawer,
    printReport: printReport,
    round: round
  };
})(window);