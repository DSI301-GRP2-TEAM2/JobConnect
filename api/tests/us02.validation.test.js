const test = require("node:test");
const assert = require("node:assert/strict");
const { validateRegisterEntreprise } = require("../src/validators");

const SECTEUR = "Technologies de l'Information (IT)";

function valid(overrides = {}) {
  return {
    nom: "TechCorp Solutions",
    nomEntreprise: "TechCorp Solutions",
    secteur: SECTEUR,
    email: "us02.test@us02.local",
    mdp: "password123",
    ...overrides,
  };
}

test("US-02 validation : accepte une entreprise valide", () => {
  const { errors, data } = validateRegisterEntreprise(valid({ email: "contact@techcorp.fr" }));
  assert.equal(errors, undefined);
  assert.equal(data.role, "entreprise");
  assert.equal(data.email, "contact@techcorp.fr");
  assert.equal(data.nom, "TechCorp Solutions");
  assert.equal(data.nomEntreprise, "TechCorp Solutions");
  assert.equal(data.secteur, SECTEUR);
});

test("US-02 validation : refuse un nom vide", () => {
  const { errors } = validateRegisterEntreprise(valid({ nom: "" }));
  assert.ok(errors.some((e) => e.includes("nom")));
});

test("US-02 validation : refuse un nomEntreprise vide", () => {
  const { errors } = validateRegisterEntreprise(valid({ nomEntreprise: "" }));
  assert.ok(errors.some((e) => e.includes("nomEntreprise")));
});

test("US-02 validation : refuse un secteur manquant", () => {
  const body = valid();
  delete body.secteur;
  const { errors } = validateRegisterEntreprise(body);
  assert.ok(errors.some((e) => e.includes("secteur") && e.includes("obligatoire")));
});

test("US-02 validation : refuse un secteur vide", () => {
  const { errors } = validateRegisterEntreprise(valid({ secteur: "" }));
  assert.ok(errors.some((e) => e.includes("secteur") && e.includes("obligatoire")));
});

test("US-02 validation : refuse un secteur avec seulement des espaces", () => {
  const { errors } = validateRegisterEntreprise(valid({ secteur: "   " }));
  assert.ok(errors.some((e) => e.includes("secteur") && e.includes("obligatoire")));
});

test("US-02 validation : refuse un e-mail invalide", () => {
  const { errors } = validateRegisterEntreprise(valid({ email: "pas-un-email" }));
  assert.ok(errors.some((e) => e.includes("email")));
});

test("US-02 validation : refuse un mot de passe vide", () => {
  const { errors } = validateRegisterEntreprise(valid({ mdp: "" }));
  assert.ok(errors.some((e) => e.includes("mdp") && e.includes("obligatoire")));
});

test("US-02 validation : refuse un mot de passe trop court", () => {
  const { errors } = validateRegisterEntreprise(valid({ mdp: "1234567" }));
  assert.ok(errors.some((e) => e.includes("8 caractères")));
});

test("US-02 validation : refuse un mot de passe trop long (> 72)", () => {
  const { errors } = validateRegisterEntreprise(valid({ mdp: "a".repeat(73) }));
  assert.ok(errors.some((e) => e.includes("72")));
});

test("US-02 validation : accepte un siteWeb optionnel", () => {
  const { errors, data } = validateRegisterEntreprise(valid({ siteWeb: "https://techcorp.fr" }));
  assert.equal(errors, undefined);
  assert.equal(data.siteWeb, "https://techcorp.fr");
});

test("US-02 validation : refuse un siteWeb invalide", () => {
  const { errors } = validateRegisterEntreprise(valid({ siteWeb: "not-a-url" }));
  assert.ok(errors.some((e) => e.includes("siteWeb")));
});

test("US-02 validation : refuse un siteWeb qui n'est pas http(s)", () => {
  const { errors } = validateRegisterEntreprise(valid({ siteWeb: "ftp://techcorp.fr" }));
  assert.ok(errors.some((e) => e.includes("siteWeb")));
});

test("US-02 validation : refuse un telephone invalide", () => {
  const { errors } = validateRegisterEntreprise(valid({ telephone: "abc" }));
  assert.ok(errors.some((e) => e.includes("telephone")));
});

test("US-02 validation : force le rôle à entreprise", () => {
  const { errors, data } = validateRegisterEntreprise(valid({ role: "entreprise" }));
  assert.equal(errors, undefined);
  assert.equal(data.role, "entreprise");
});

test("US-02 validation : refuse si le client envoie role=candidat", () => {
  const { errors } = validateRegisterEntreprise(valid({ role: "candidat" }));
  assert.ok(errors.some((e) => e.includes("rôle")));
});

test("US-02 validation : refuse un corps invalide", () => {
  const { errors } = validateRegisterEntreprise(null);
  assert.ok(errors);
});

test("US-02 validation : stocke l'e-mail en minuscules", () => {
  const { data } = validateRegisterEntreprise(valid({ email: "Mixed.Case@Example.COM" }));
  assert.equal(data.email, "mixed.case@example.com");
});

test("US-02 validation : retire les espaces autour du secteur", () => {
  const { data } = validateRegisterEntreprise(valid({ secteur: `  ${SECTEUR}  ` }));
  assert.equal(data.secteur, SECTEUR);
});