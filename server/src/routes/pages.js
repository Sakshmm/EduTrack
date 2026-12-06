/**
 * Legacy vanilla-JS pages (../legacy). They stay fully functional while the
 * React client is rebuilt, and the DOM/Promises demo stays at /demo.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { Router } from "express";
import { requirePageRole } from "../middleware/auth.js";

export const LEGACY_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "legacy");

const page = name => (req, res) => res.sendFile(path.join(LEGACY_DIR, name));

const router = Router();

router.get(["/", "/login.html"], page("login.html"));
router.get("/demo", page("index.html"));

// Dashboards: redirect to the login page when not signed in with the right role.
router.get("/student.html", requirePageRole("student"), page("student.html"));
router.get("/teacher.html", requirePageRole("teacher"), page("teacher.html"));

// Only the legacy folder is public. The dashboards are matched above first.
router.use(express.static(LEGACY_DIR, { index: false, dotfiles: "deny" }));

export default router;
