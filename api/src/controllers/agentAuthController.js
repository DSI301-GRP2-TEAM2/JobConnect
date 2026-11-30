const { loginHandler } = require("./authController");

const context = {
  error: (...args) => console.error(...args),
  log: (...args) => console.log(...args),
};

const MESSAGE_AGENT_SEUL =
  "Accès réservé aux agents. Candidats et entreprises : connectez-vous depuis le site JobConnect.";

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };
}

function renderLogin(req, res) {
  res.render("agent/login", { error: null });
}

async function submitLogin(req, res) {
  try {
    const result = await loginHandler({ json: async () => req.body }, context);

    if (result.status !== 200) {
      const error =
        result.status === 400
          ? "E-mail et mot de passe obligatoires"
          : result.jsonBody?.error || "Erreur serveur";
      return res.status(result.status).render("agent/login", { error });
    }

    const { token, user } = result.jsonBody;

    if (String(user.role).toLowerCase() !== "agent") {
      return res.status(403).render("agent/login", { error: MESSAGE_AGENT_SEUL });
    }

    res.cookie("token", token, {
      ...cookieOptions(),
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.redirect("/me");
  } catch (err) {
    console.error(err);
    return res.status(500).render("agent/login", { error: "Erreur serveur" });
  }
}

function renderMe(req, res) {
  res.render("agent/me", { user: req.user });
}

function logout(req, res) {
  ["token", "agent_token", "jwt"].forEach((name) => {
    res.clearCookie(name, cookieOptions());
  });
  res.set("Cache-Control", "no-store");
  return res.redirect("/login");
}

module.exports = { renderLogin, submitLogin, renderMe, logout };