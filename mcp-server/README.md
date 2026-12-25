# Zest MCP Server (`wacrm-mcp`)

A [Model Context Protocol](https://modelcontextprotocol.io) server for **Zest — Zero-Markup WhatsApp CRM & Oct-2026 Cost Guard**. It lets MCP clients (Claude Desktop, Claude Code, Cursor, and other MCP hosts) query and operate your workspace over Zest's public [`/api/v1`](../docs/public-api.md) REST API.

> **Package compatibility:** The npm package / binary identifier remains `wacrm-mcp`, API keys keep prefix `wacrm_live_`, and both `ZEST_*` (preferred) and `WACRM_*` (legacy alias) environment variables are supported.

## Prerequisites

1. A running Zest workspace (Business or Agency plan required when `ENFORCE_PLAN_LIMITS=true`).
2. An API key created under **Settings → Power / Developer → API Keys** with the minimum required scopes.

## Configuration

| Variable | Legacy Alias | Required | Purpose |
| --- | --- | --- | --- |
| `ZEST_BASE_URL` | `WACRM_BASE_URL` | yes | Base URL of your Zest instance, e.g. `https://app.example.com` |
| `ZEST_API_KEY` | `WACRM_API_KEY` | yes | Workspace API key (`wacrm_live_...`) |
| `ZEST_ENABLE_WRITES` | `WACRM_ENABLE_WRITES` | no | `true` to expose contact writes and single-message sending |
| `ZEST_ENABLE_BROADCASTS` | `WACRM_ENABLE_BROADCASTS` | no | `true` to expose mass broadcasts (requires writes enabled) |

### Claude Desktop / Claude Code / Cursor

```jsonc
{
  "mcpServers": {
    "zest": {
      "command": "npx",
      "args": ["-y", "wacrm-mcp"],
      "env": {
        "ZEST_BASE_URL": "https://app.example.com",
        "ZEST_API_KEY": "wacrm_live_xxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

The default configuration is **read-only**. Add `"ZEST_ENABLE_WRITES": "true"` (and optionally `"ZEST_ENABLE_BROADCASTS": "true"`) only when you want the assistant to mutate contacts or send messages.

## Tools

| Tool | Group | Scope needed | Description |
| --- | --- | --- | --- |
| `whoami` | read | *(any valid key)* | Show the bound account and scopes |
| `list_contacts` | read | `contacts:read` | List/search contacts |
| `get_contact` | read | `contacts:read` | Read one contact |
| `list_conversations` | read | `conversations:read` | List conversations |
| `get_conversation` | read | `conversations:read` | Read one conversation |
| `list_messages` | read | `messages:read` | List messages in a conversation |
| `get_broadcast` | read | `broadcasts:send` | Poll broadcast status |
| `send_message` | write | `messages:send` | Send a WhatsApp message |
| `create_contact` | write | `contacts:write` | Find-or-create a contact |
| `update_contact` | write | `contacts:write` | Update a contact / replace tags |
| `send_broadcast` | broadcast | `broadcasts:send` | Launch a template broadcast (`confirm: true` required) |

## Development

```bash
npm install
npm run build
npm run typecheck
npm start
```

Logs write to **stderr**; stdout is reserved for MCP protocol frames.

## License

MIT — see [../LICENSE](../LICENSE) and [../THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
