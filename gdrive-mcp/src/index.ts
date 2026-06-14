import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { google } from "googleapis";
import { authorize } from "./auth.js";

const auth = await authorize();
const drive = google.drive({ version: "v3", auth });

const server = new Server(
  { name: "gdrive-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "list_files",
      description: "List files in a folder (default: root My Drive)",
      inputSchema: {
        type: "object",
        properties: {
          folderId: { type: "string", description: "Folder ID (default: root)" },
          pageSize: { type: "number", description: "Max results (default 20)" },
        },
      },
    },
    {
      name: "search_files",
      description: "Search files by name or content",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query (Drive query syntax)" },
          pageSize: { type: "number" },
        },
        required: ["query"],
      },
    },
    {
      name: "get_file",
      description: "Get metadata of a file or folder",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
        },
        required: ["fileId"],
      },
    },
    {
      name: "create_folder",
      description: "Create a new folder",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string" },
          parentId: { type: "string", description: "Parent folder ID (default: root)" },
        },
        required: ["name"],
      },
    },
    {
      name: "rename_file",
      description: "Rename a file or folder",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
          newName: { type: "string" },
        },
        required: ["fileId", "newName"],
      },
    },
    {
      name: "move_file",
      description: "Move a file or folder to a different parent folder",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
          newParentId: { type: "string" },
        },
        required: ["fileId", "newParentId"],
      },
    },
    {
      name: "rename_and_move_file",
      description: "Rename and move a file in one operation",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
          newName: { type: "string" },
          newParentId: { type: "string" },
        },
        required: ["fileId", "newName", "newParentId"],
      },
    },
    {
      name: "delete_file",
      description: "Permanently delete a file or folder (cannot be undone)",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
        },
        required: ["fileId"],
      },
    },
    {
      name: "trash_file",
      description: "Move a file or folder to trash (recoverable)",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
        },
        required: ["fileId"],
      },
    },
    {
      name: "copy_file",
      description: "Copy a file to a destination folder with optional new name",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
          newName: { type: "string" },
          parentId: { type: "string" },
        },
        required: ["fileId"],
      },
    },
    {
      name: "upload_file",
      description: "Upload a text file to Google Drive",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string" },
          content: { type: "string" },
          mimeType: { type: "string", description: "MIME type (default: text/plain)" },
          parentId: { type: "string" },
        },
        required: ["name", "content"],
      },
    },
    {
      name: "read_file",
      description: "Read the text content of a file",
      inputSchema: {
        type: "object",
        properties: {
          fileId: { type: "string" },
          exportMimeType: {
            type: "string",
            description: "For Google Docs/Sheets: export MIME type (e.g. text/plain)",
          },
        },
        required: ["fileId"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;

  try {
    switch (name) {
      case "list_files": {
        const folderId = (args?.folderId as string) ?? "root";
        const pageSize = (args?.pageSize as number) ?? 20;
        const q = `'${folderId}' in parents and trashed = false`;
        const res = await drive.files.list({
          q,
          pageSize,
          fields: "files(id,name,mimeType,size,modifiedTime,parents)",
        });
        return { content: [{ type: "text", text: JSON.stringify(res.data.files, null, 2) }] };
      }

      case "search_files": {
        const res = await drive.files.list({
          q: args?.query as string,
          pageSize: (args?.pageSize as number) ?? 20,
          fields: "files(id,name,mimeType,size,modifiedTime,parents)",
        });
        return { content: [{ type: "text", text: JSON.stringify(res.data.files, null, 2) }] };
      }

      case "get_file": {
        const res = await drive.files.get({
          fileId: args?.fileId as string,
          fields: "id,name,mimeType,size,modifiedTime,parents,webViewLink",
        });
        return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
      }

      case "create_folder": {
        const res = await drive.files.create({
          requestBody: {
            name: args?.name as string,
            mimeType: "application/vnd.google-apps.folder",
            parents: args?.parentId ? [args.parentId as string] : undefined,
          },
          fields: "id,name,webViewLink",
        });
        return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
      }

      case "rename_file": {
        const res = await drive.files.update({
          fileId: args?.fileId as string,
          requestBody: { name: args?.newName as string },
          fields: "id,name",
        });
        return { content: [{ type: "text", text: `Renamed to: ${res.data.name}` }] };
      }

      case "move_file": {
        const file = await drive.files.get({
          fileId: args?.fileId as string,
          fields: "parents",
        });
        const prevParents = (file.data.parents ?? []).join(",");
        const res = await drive.files.update({
          fileId: args?.fileId as string,
          addParents: args?.newParentId as string,
          removeParents: prevParents,
          fields: "id,name,parents",
        });
        return { content: [{ type: "text", text: `Moved: ${JSON.stringify(res.data)}` }] };
      }

      case "rename_and_move_file": {
        const file = await drive.files.get({
          fileId: args?.fileId as string,
          fields: "parents",
        });
        const prevParents = (file.data.parents ?? []).join(",");
        const res = await drive.files.update({
          fileId: args?.fileId as string,
          addParents: args?.newParentId as string,
          removeParents: prevParents,
          requestBody: { name: args?.newName as string },
          fields: "id,name,parents",
        });
        return { content: [{ type: "text", text: `Renamed & moved: ${JSON.stringify(res.data)}` }] };
      }

      case "delete_file": {
        await drive.files.delete({ fileId: args?.fileId as string });
        return { content: [{ type: "text", text: `File ${args?.fileId} permanently deleted.` }] };
      }

      case "trash_file": {
        await drive.files.update({
          fileId: args?.fileId as string,
          requestBody: { trashed: true },
        });
        return { content: [{ type: "text", text: `File ${args?.fileId} moved to trash.` }] };
      }

      case "copy_file": {
        const res = await drive.files.copy({
          fileId: args?.fileId as string,
          requestBody: {
            name: args?.newName as string | undefined,
            parents: args?.parentId ? [args.parentId as string] : undefined,
          },
          fields: "id,name,webViewLink",
        });
        return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
      }

      case "upload_file": {
        const { Readable } = await import("stream");
        const res = await drive.files.create({
          requestBody: {
            name: args?.name as string,
            parents: args?.parentId ? [args.parentId as string] : undefined,
          },
          media: {
            mimeType: (args?.mimeType as string) ?? "text/plain",
            body: Readable.from([args?.content as string]),
          },
          fields: "id,name,webViewLink",
        });
        return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
      }

      case "read_file": {
        const fileId = args?.fileId as string;
        const exportMime = args?.exportMimeType as string | undefined;

        if (exportMime) {
          const res = await drive.files.export(
            { fileId, mimeType: exportMime },
            { responseType: "text" }
          );
          return { content: [{ type: "text", text: res.data as string }] };
        } else {
          const res = await drive.files.get(
            { fileId, alt: "media" },
            { responseType: "text" }
          );
          return { content: [{ type: "text", text: res.data as string }] };
        }
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Google Drive MCP server running.");
