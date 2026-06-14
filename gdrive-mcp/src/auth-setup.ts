#!/usr/bin/env node
// Run this once to exchange the auth code for a token:
//   node dist/auth-setup.js <CODE_FROM_GOOGLE>
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getOAuth2Client } from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOKEN_PATH = path.join(__dirname, "..", "token.json");

const code = process.argv[2];
if (!code) {
  console.error("Usage: node dist/auth-setup.js <AUTH_CODE>");
  process.exit(1);
}

const client = getOAuth2Client();
const { tokens } = await client.getToken(code);
fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
console.log("✅ Token saved to", TOKEN_PATH);
console.log("You can now start the MCP server.");
