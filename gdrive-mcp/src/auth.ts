import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOKEN_PATH = path.join(__dirname, "..", "token.json");
const CREDS_PATH = path.join(__dirname, "..", "credentials.json");

const SCOPES = ["https://www.googleapis.com/auth/drive"];

export function getOAuth2Client(): OAuth2Client {
  if (!fs.existsSync(CREDS_PATH)) {
    throw new Error(
      `credentials.json not found at ${CREDS_PATH}.\n` +
      `Please download it from Google Cloud Console and place it there.`
    );
  }
  const creds = JSON.parse(fs.readFileSync(CREDS_PATH, "utf-8"));
  const { client_id, client_secret, redirect_uris } =
    creds.installed || creds.web;
  return new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
}

export async function authorize(): Promise<OAuth2Client> {
  const client = getOAuth2Client();

  if (fs.existsSync(TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf-8"));
    client.setCredentials(token);
    // Refresh token if expired
    client.on("tokens", (tokens) => {
      const current = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf-8"));
      fs.writeFileSync(TOKEN_PATH, JSON.stringify({ ...current, ...tokens }));
    });
    return client;
  }

  // First-time auth flow
  const authUrl = client.generateAuthUrl({ access_type: "offline", scope: SCOPES });
  console.error("\n=== Google Drive Authorization Required ===");
  console.error("Open this URL in your browser:\n");
  console.error(authUrl);
  console.error("\nAfter authorizing, run: node dist/auth-setup.js <CODE>");
  process.exit(1);
}
