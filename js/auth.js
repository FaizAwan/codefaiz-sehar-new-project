/* Demo auth: no passwords are stored or checked. Role is chosen at login. */
(function (global) {
  "use strict";

  var Auth = {
    login: function (email, role) {
      var users = Data.readTable("users");
      var found = users.find(function (u) { return u.email === email && u.role === role; });
      var name = found ? found.name : (email.split("@")[0] || "User");
      Data.session.set({ email: email, role: role, name: name, at: Data.now() });
      Data.audit("login", "session", "", role + " logged in");
      return Data.session.get();
    },
    logout: function () {
      Data.audit("logout", "session", "", "Logged out");
      Data.session.clear();
      location.href = "login.html";
    },
    /* Call on every protected page. Redirects to login if no session. */
    require: function () {
      var s = Data.session.get();
      if (!s) { location.href = "login.html"; return null; }
      return s;
    },
    isOwner: function () {
      var s = Data.session.get();
      return !!s && s.role === "owner";
    }
  };
  global.Auth = Auth;
})(window);