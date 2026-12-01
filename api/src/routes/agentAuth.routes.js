const express = require("express");
const { renderLogin, submitLogin, renderMe } = require("../controllers/agentAuthController");
const { getAgentSession, requireAgentSession } = require("../middleware/auth");

const router = express.Router();

router.get("/", (req, res) => {
  res.redirect(getAgentSession(req) ? "/me" : "/login");
});
router.get("/login", renderLogin);
router.post("/login", submitLogin);
router.get("/me", requireAgentSession, renderMe);

module.exports = router;