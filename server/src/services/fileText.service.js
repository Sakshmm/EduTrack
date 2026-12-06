/**
 * Plain-text extraction from uploaded files (used by the similarity checker).
 *
 * pdf-parse is a CommonJS-only package, so it is loaded with createRequire
 * from this ES module. That is the standard bridge between the two module
 * systems: `import` cannot load it directly without a default-export shim.
 */
import { createRequire } from "node:module";
import fsp from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import { logger } from "../utils/logger.js";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

const MAX_TEXT_LENGTH = 200_000;

export async function extractFileText(filePath) {
    const extension = path.extname(filePath).toLowerCase();

    try {
        let text = "";

        if (extension === ".pdf") {
            const buffer = await fsp.readFile(filePath);
            text = (await pdfParse(buffer)).text || "";
        } else if (extension === ".docx") {
            text = (await mammoth.extractRawText({ path: filePath })).value || "";
        } else if (extension === ".txt") {
            text = await fsp.readFile(filePath, "utf8");
        }

        return text.slice(0, MAX_TEXT_LENGTH);
    } catch (error) {
        // A file we cannot parse is still a valid submission; it is simply
        // excluded from similarity checks.
        logger.warn(`Text extraction failed for ${path.basename(filePath)}: ${error.message}`);
        return "";
    }
}
