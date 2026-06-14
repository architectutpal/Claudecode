# Google Drive MCP Server — Setup Guide

## Step 1: Create Google Cloud Credentials

1. Go to https://console.cloud.google.com/
2. Create a new project (or use an existing one)
3. Enable the **Google Drive API**:
   - APIs & Services → Enable APIs → search "Google Drive API" → Enable
4. Create OAuth credentials:
   - APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID
   - Application type: **Desktop app**
   - Download the JSON file
5. Rename it to `credentials.json` and place it in this folder (`gdrive-mcp/`)

## Step 2: Authorize

```bash
cd gdrive-mcp
node dist/index.js
```

This will print an authorization URL. Open it in your browser, authorize, copy the code, then run:

```bash
node dist/auth-setup.js YOUR_AUTH_CODE_HERE
```

This saves `token.json` — you only need to do this once.

## Step 3: Register as MCP Server in Claude Code

Add this to your Claude Code settings (`~/.claude/settings.json`):

```json
{
  "mcpServers": {
    "gdrive-full": {
      "command": "node",
      "args": ["/absolute/path/to/gdrive-mcp/dist/index.js"]
    }
  }
}
```

Replace `/absolute/path/to/gdrive-mcp` with the actual path.

## Available Tools

| Tool | Description |
|------|-------------|
| `list_files` | List files in a folder |
| `search_files` | Search by name/content |
| `get_file` | Get file metadata |
| `create_folder` | Create a new folder |
| `rename_file` | ✅ Rename a file or folder |
| `move_file` | ✅ Move to a different folder |
| `rename_and_move_file` | ✅ Rename + move in one step |
| `delete_file` | ✅ Permanently delete |
| `trash_file` | ✅ Move to trash (recoverable) |
| `copy_file` | Copy a file |
| `upload_file` | Upload text content |
| `read_file` | Read file content |
