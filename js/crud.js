/* ==========================================================
   crud.js : one generic list / detail / form engine.
   Each module in modules.js describes its fields, and this
   file renders search, filter, sort, pagination, details,
   create / edit with validation, delete or cancel with reason.
   ========================================================== */
(function (global) {
  "use strict";

  var PAGE_SIZE = 8;

  function Crud(root, def) {
    this.root = root;
    this.def = def;
    this.store = Data[def.store];
    this.state = { q: "", sort: def.defaultSort || "createdAt", dir: -1, page: 1, filter: "all" };
  }

  Crud.prototype.rows = function () {
    var self = this, q = this.state.q.toLowerCase();
    var rows = this.store.list();
    if (this.def.filters && this.state.filter !== "all") {
      var f = this.def.filters.find(function (x) { return x.key === self.state.filter; });
      if (f) rows = rows.filter(f.fn);
    }
    if (q) {
      rows = rows.filter(function (r) {
        return self.def.searchFields.some(function (k) {
          return String(r[k] == null ? "" : r[k]).toLowerCase().indexOf(q) > -1;
        });
      });
    }
    var s = this.state.sort, d = this.state.dir;
    rows = rows.slice().sort(function (a, b) {
      var x = a[s], y = b[s];
      if (typeof x === "number" && typeof y === "number") return (x - y) * d;
      return String(x == null ? "" : x).localeCompare(String(y == null ? "" : y)) * d;
    });
    return rows;
  };

  Crud.prototype.render = function () {
    var self = this, def = this.def;
    var all = this.rows();
    var pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
    if (this.state.page > pages) this.state.page = pages;
    var slice = all.slice((this.state.page - 1) * PAGE_SIZE, this.state.page * PAGE_SIZE);
    var E = UI.esc;

    var filterHtml = "";
    if (def.filters) {
      filterHtml = '<label class="sr-only" for="flt">Filter</label><select id="flt" style="width:auto">' +
        '<option value="all">All</option>' +
        def.filters.map(function (f) {
          return '<option value="' + E(f.key) + '"' + (self.state.filter === f.key ? " selected" : "") + ">" + E(f.label) + "</option>";
        }).join("") + "</select>";
    }

    var canWrite = !def.readOnly;
    var toolbar =
      '<div class="toolbar">' +
      '<div class="grow"><label for="q" class="sr-only">Search</label>' +
      '<input id="q" type="search" placeholder="Search ' + E(def.title.toLowerCase()) + '..." value="' + E(this.state.q) + '"></div>' +
      filterHtml +
      (canWrite && !def.noCreate ? '<button class="btn" id="addBtn">+ Add ' + E(def.singular) + "</button>" : "") +
      "</div>";

    var head = def.columns.map(function (c) {
      if (c.noSort) return '<th' + (c.num ? ' class="num"' : "") + ">" + E(c.label) + "</th>";
      var arrow = self.state.sort === c.key ? (self.state.dir > 0 ? " ▲" : " ▼") : "";
      return '<th' + (c.num ? ' class="num"' : "") + '><button class="sort" data-sort="' + E(c.key) + '">' + E(c.label) + arrow + "</button></th>";
    }).join("") + "<th>Actions</th>";

    var body;
    if (!slice.length) {
      var emptyMsg = this.state.q || this.state.filter !== "all"
        ? "No results match your search or filter. Try clearing them."
        : (def.emptyText || "Nothing here yet.");
      body = '<tr><td colspan="' + (def.columns.length + 1) + '"><div class="empty"><h3>No ' + E(def.title.toLowerCase()) + ' found</h3><p>' + E(emptyMsg) + "</p>" +
        (canWrite && !def.noCreate && !this.state.q ? '<button class="btn" data-add>+ Add ' + E(def.singular) + "</button>" : "") +
        "</div></td></tr>";
    } else {
      body = slice.map(function (r) {
        var cells = def.columns.map(function (c) {
          var v = c.render ? c.render(r) : E(r[c.key]);
          return "<td" + (c.num ? ' class="num"' : "") + ">" + v + "</td>";
        }).join("");
        var actions = '<button class="btn btn-outline btn-sm" data-view="' + E(r.id) + '">View</button> ';
        if (canWrite && !def.noEdit && !r.locked) actions += '<button class="btn btn-outline btn-sm" data-edit="' + E(r.id) + '">Edit</button> ';
        if (canWrite && !def.noDelete) {
          if (this.store.softDelete && !r.locked && r.status !== "cancelled") {
            actions += '<button class="btn btn-danger btn-sm" data-cancel="' + E(r.id) + '">' + E(def.cancelLabel || "Cancel") + "</button>";
          } else if (!this.store.softDelete && !r.locked) {
            actions += '<button class="btn btn-danger btn-sm" data-del="' + E(r.id) + '">Delete</button>';
          }
        }
        return "<tr>" + cells + "<td>" + actions + "</td></tr>";
      }, this).join("");
    }

    var pager =
      '<div class="pagination">' +
      '<span class="hint">' + all.length + " record(s)</span>" +
      '<button class="btn btn-outline btn-sm" data-page="prev"' + (this.state.page <= 1 ? " disabled" : "") + ">Prev</button>" +
      "<span>Page " + this.state.page + " of " + pages + "</span>" +
      '<button class="btn btn-outline btn-sm" data-page="next"' + (this.state.page >= pages ? " disabled" : "") + ">Next</button>" +
      "</div>";

    this.root.innerHTML =
      '<div class="breadcrumb"><a href="dashboard.html">Home</a> / ' + E(def.group || "") + " / " + E(def.title) + "</div>" +
      '<h1>' + E(def.title) + "</h1>" +
      '<p class="hint">' + E(def.description || "") + "</p>" +
      '<div id="notice" aria-live="polite"></div>' +
      '<div class="card">' + toolbar +
      '<div class="table-wrap"><table><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      pager + "</div>";

    this.bind();
  };

  Crud.prototype.bind = function () {
    var self = this, root = this.root;
    var q = root.querySelector("#q");
    q.addEventListener("input", function () { self.state.q = q.value; self.state.page = 1; self.render(); root.querySelector("#q").focus(); });
    var flt = root.querySelector("#flt");
    if (flt) flt.addEventListener("change", function () { self.state.filter = flt.value; self.state.page = 1; self.render(); });
    var add = root.querySelector("#addBtn");
    if (add) add.addEventListener("click", function () { self.openForm(null); });
    var addEmpty = root.querySelector("[data-add]");
    if (addEmpty) addEmpty.addEventListener("click", function () { self.openForm(null); });

    root.querySelectorAll("[data-sort]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-sort");
        if (self.state.sort === k) self.state.dir *= -1; else { self.state.sort = k; self.state.dir = 1; }
        self.render();
      });
    });
    root.querySelectorAll("[data-page]").forEach(function (b) {
      b.addEventListener("click", function () {
        self.state.page += b.getAttribute("data-page") === "next" ? 1 : -1;
        self.render();
      });
    });
    root.querySelectorAll("[data-view]").forEach(function (b) { b.addEventListener("click", function () { self.openDetail(b.getAttribute("data-view")); }); });
    root.querySelectorAll("[data-edit]").forEach(function (b) { b.addEventListener("click", function () { self.openForm(b.getAttribute("data-edit")); }); });
    root.querySelectorAll("[data-del]").forEach(function (b) { b.addEventListener("click", function () { self.askDelete(b.getAttribute("data-del")); }); });
    root.querySelectorAll("[data-cancel]").forEach(function (b) { b.addEventListener("click", function () { self.askCancel(b.getAttribute("data-cancel")); }); });
  };

  Crud.prototype.notice = function (msg, type) {
    var n = this.root.querySelector("#notice");
    if (n) n.innerHTML = '<div class="card" style="border-color:' +
      (type === "error" ? "#fca5a5" : "#86efac") + '">' + UI.esc(msg) + "</div>";
    UI.toast(msg, type === "error" ? "error" : "success");
  };

  Crud.prototype.openDetail = function (id) {
    var r = this.store.get(id);
    if (!r) return this.notice("Record not found.", "error");
    var def = this.def, E = UI.esc;
    var rows = def.fields.map(function (f) {
      var v = f.render ? f.render(r) : (f.type === "money" ? UI.money(r[f.key]) : E(r[f.key] == null || r[f.key] === "" ? "-" : r[f.key]));
      return "<dt>" + E(f.label) + "</dt><dd>" + v + "</dd>";
    }).join("");
    var extra = "<dt>Status</dt><dd>" + UI.badge(r.status || "active") + "</dd>" +
      (r.cancelReason ? "<dt>Cancel reason</dt><dd>" + E(r.cancelReason) + "</dd>" : "") +
      "<dt>Created</dt><dd>" + E(new Date(r.createdAt).toLocaleString()) + "</dd>" +
      "<dt>Updated</dt><dd>" + E(new Date(r.updatedAt || r.createdAt).toLocaleString()) + "</dd>";
    UI.modal({
      title: def.singular + " details",
      body: '<dl class="detail">' + rows + extra + "</dl>",
      actions: '<button class="btn btn-outline" data-x="close">Close</button>'
    }).el.querySelector('[data-x="close"]').addEventListener("click", function () {
      document.querySelector(".modal-backdrop") && document.querySelector(".modal-backdrop").remove();
    });
  };

  Crud.prototype.openForm = function (id) {
    var self = this, def = this.def, E = UI.esc;
    var editing = id ? this.store.get(id) : null;
    if (id && !editing) return this.notice("Record not found.", "error");
    var values = editing || {};

    var fieldsHtml = def.fields.filter(function (f) { return !f.hideInForm; }).map(function (f) {
      var val = values[f.key] == null ? (f.default || "") : values[f.key];
      var input;
      if (f.type === "select") {
        var opts = f.options ? f.options() : [];
        input = '<select id="f_' + f.key + '">' + (f.required ? "" : '<option value="">-- none --</option>') +
          opts.map(function (o) {
            return '<option value="' + E(o.value) + '"' + (String(val) === String(o.value) ? " selected" : "") + ">" + E(o.label) + "</option>";
          }).join("") + "</select>";
      } else if (f.type === "textarea") {
        input = '<textarea id="f_' + f.key + '" rows="3">' + E(val) + "</textarea>";
      } else if (f.type === "checkbox") {
        input = '<label style="font-weight:400"><input type="checkbox" id="f_' + f.key + '" style="width:auto"' + (val ? " checked" : "") + "> " + E(f.hint || "Yes") + "</label>";
      } else {
        var t = f.type === "money" || f.type === "number" ? "number" : (f.type || "text");
        input = '<input id="f_' + f.key + '" type="' + t + '" value="' + E(val) + '"' +
          (f.min != null ? ' min="' + f.min + '"' : "") + (f.step ? ' step="' + f.step + '"' : "") +
          (f.placeholder ? ' placeholder="' + E(f.placeholder) + '"' : "") + ">";
      }
      return '<div class="field" data-field="' + f.key + '"><label for="f_' + f.key + '">' + E(f.label) +
        (f.required ? " *" : "") + "</label>" + input +
        (f.hint && f.type !== "checkbox" ? '<div class="hint">' + E(f.hint) + "</div>" : "") +
        '<div class="error" id="e_' + f.key + '"></div></div>';
    }).join("");

    var m = UI.modal({
      title: (editing ? "Edit " : "Add ") + def.singular,
      body: '<form id="crudForm" novalidate>' + fieldsHtml + '<p class="error" id="formErr"></p></form>',
      actions: '<button class="btn btn-outline" data-x="cancel" type="button">Cancel</button>' +
               '<button class="btn" data-x="save" type="submit" form="crudForm">Save</button>'
    });

    m.el.querySelector('[data-x="cancel"]').addEventListener("click", m.close);
    m.el.querySelector("#crudForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var data = {}, errors = {};
      def.fields.filter(function (f) { return !f.hideInForm; }).forEach(function (f) {
        var el = m.el.querySelector("#f_" + f.key);
        var v = f.type === "checkbox" ? el.checked : el.value.trim();
        if (f.type === "number" || f.type === "money") v = v === "" ? "" : Number(v);
        data[f.key] = v;
        var err = "";
        if (f.required && (v === "" || v == null)) err = f.label + " is required.";
        else if (f.type === "email" && v && !/^\S+@\S+\.\S+$/.test(v)) err = "Enter a valid email.";
        else if ((f.type === "money" || f.type === "number") && v !== "" && (isNaN(v) || v < (f.min == null ? -Infinity : f.min))) {
          err = f.label + " must be a number" + (f.min != null ? " of at least " + f.min : "") + ".";
        } else if (f.pattern && v && !f.pattern.test(v)) err = f.patternMsg || "Invalid format.";
        if (err) errors[f.key] = err;
      });
      m.el.querySelectorAll(".field").forEach(function (fd) { fd.classList.remove("invalid"); });
      m.el.querySelectorAll(".error").forEach(function (er) { er.textContent = ""; });
      var keys = Object.keys(errors);
      if (keys.length) {
        keys.forEach(function (k) {
          var fd = m.el.querySelector('[data-field="' + k + '"]');
          fd.classList.add("invalid");
          fd.querySelector(".error").textContent = errors[k];
        });
        m.el.querySelector("#f_" + keys[0]).focus();
        return;
      }
      try {
        if (def.beforeSave) data = def.beforeSave(data, editing) || data;
        if (editing) self.store.update(id, data); else self.store.create(data);
        m.close();
        self.notice((editing ? "Updated " : "Created ") + def.singular.toLowerCase() + " successfully.");
        self.render();
      } catch (err) {
        m.el.querySelector("#formErr").textContent = err.message || "Could not save. Please try again.";
      }
    });
  };

  Crud.prototype.askDelete = function (id) {
    var self = this, r = this.store.get(id);
    UI.confirmDialog("Delete " + this.def.singular + "?",
      "This removes \"" + (r && (r.name || r.title || r.ref)) + "\" permanently. This cannot be undone.",
      "Yes, delete",
      function () {
        try { self.store.remove(id); self.notice(self.def.singular + " deleted."); self.render(); }
        catch (e) { self.notice(e.message, "error"); }
      });
  };

  Crud.prototype.askCancel = function (id) {
    var self = this, def = this.def;
    UI.reasonDialog((def.cancelLabel || "Cancel") + " " + def.singular + "?",
      "The record is kept for audit. It will be marked cancelled and locked.",
      def.cancelLabel || "Cancel record",
      function (reason) {
        try { self.store.remove(id, reason); self.notice(def.singular + " cancelled. Record kept for audit."); self.render(); }
        catch (e) { self.notice(e.message, "error"); }
      });
  };

  global.Crud = Crud;
})(window);