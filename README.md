# Leitvia Skills

Agent skills and workflows for WordPress sites with the theme Leitvia and the plugin Leitvia Studio. They teach an AI coding agent (Claude Code, Codex CLI, Gemini CLI, Cursor, GitHub Copilot and other agents that read Agent Skills) how to set up, design, build, maintain, check and migrate such a site, look after its shop, write its news, improve how it is found and report on it, with a person at each checkpoint or unattended. The agent works only through the abilities of Leitvia Studio, so every change passes the same checks, autonomy levels, snapshots and change packages as in the backend.

## What is inside

| Folder | Content |
|---|---|
| `skills/` | Twelve skills in the Agent Skills format, one folder each with a short `SKILL.md` and, under `references/`, the details it names when they are needed: `leitvia-setup`, `leitvia-design`, `leitvia-page`, `leitvia-pattern`, `leitvia-maintain`, `leitvia-a11y`, `leitvia-migrate`, `leitvia-shop`, `leitvia-news`, `leitvia-seo-geo`, `leitvia-report`, `leitvia-audit`. `leitvia-a11y` also brings `scripts/check-pages.mjs`, a [page check](skills/leitvia-a11y/references/page-check.md) of many public pages in one browser (widths 1920 to 320 px, axe, other hosts, squeezed text, words and links against the old site). |
| `workflows/` | `new-site`, `new-site-operator`, `maintenance-cycle` and `migrate-site`: several skills in a row with fixed checkpoints and a mode chosen at the start. |
| `handbook/` | The agent handbook, generated from Leitvia Studio: `README.md` (rules and an index of all abilities), one page per ability under `abilities/`, every rejection in `rejections.md`, and the abilities with their schemas in `abilities.json`. A skill loads the rules and only the pages of the abilities it calls. |
| `.claude-plugin/`, `.mcp.json` | The manifests that let Claude Code install the package as a plugin, and the MCP server of your site that the plugin connects. |
| `plugin.json`, `.agents/` | The manifest and the marketplace that let Codex install the package as a plugin. |
| `scenarios/`, `tests/`, `tools/` | Test scenarios, their runner and the handbook generator, for development. Agents do not need them. |

Each skill stops at checkpoints and asks the person: before the first write, before anything goes live, for facts only the person knows (legal texts, prices, organization data), and after a rejection it could not fix in one attempt. When no person answers (a scheduled or hosted run), the section Unattended of each skill gives every checkpoint its answer, and the rules for every task in the [agent handbook](handbook/README.md#rules-for-every-task) hold the rest: writes only into a change package, facts only from a named source, open questions in the report, nothing live.

## Skill format

Each `SKILL.md` is built like the skills of [WordPress/agent-skills](https://github.com/WordPress/agent-skills): frontmatter with `name`, `description` and `compatibility` (minimum versions of WordPress and PHP first), then When to use, Inputs required, Procedure, Verification, Failure modes / debugging and Escalation, in this order. The sections of Leitvia sit between them where they belong: Modes and Ground rules before the procedure, Report after the checks, Unattended and Limits at the end. Escalation lists the checkpoints, and Unattended gives each one its answer for a run without a person. Details stay in `references/`, so a `SKILL.md` stays short.

## 1. Prepare the site

- WordPress 7.1 or later and PHP 8.2 or later, with HTTPS. Application passwords of WordPress work only over HTTPS (or on a local development site).
- The theme **Leitvia** and the plugin **Leitvia Studio**, both free on WordPress.org: search for them under **Appearance, Themes, Add New Theme** and **Plugins, Add New Plugin**, or see [Leitvia on WordPress.org](https://wordpress.org/themes/leitvia/) and [Leitvia Studio on WordPress.org](https://wordpress.org/plugins/leitvia-studio/). The zips of every version are also in the releases of [cmsadmins/leitvia](https://github.com/cmsadmins/leitvia/releases) and [cmsadmins/leitvia-studio](https://github.com/cmsadmins/leitvia-studio/releases).
- For MCP nothing else: Leitvia Studio brings its MCP server. The plugin **MCP Adapter** is not needed; when active, its default server lists the Leitvia abilities too, with the same checks.

With WP-CLI on the server, the bootstrap in [workflows/new-site.md](workflows/new-site.md#bootstrap-the-operator-or-the-runner-before-the-agent) does this step and creates the agent user of step 2. For a test site on your own machine the same section starts WordPress Playground from a blueprint, without a server. For a lasting local project with Leitvia Pro, [Start a local project with an AI agent](https://leitvia.com/docs/agents/local-project/) has one prompt for Claude Code or Codex that sets up @wordpress/env, the skills and the MCP connection in an empty folder.

### Test site with WordPress Playground

For a test or demo run on your own machine, without a server, the Playground CLI (`@wp-playground/cli`, needs Node.js) starts a site from a blueprint. Save as `blueprint.json`:

```json
{
	"$schema": "https://playground.wordpress.net/blueprint-schema.json",
	"preferredVersions": { "php": "8.4", "wp": "7.2" },
	"constants": { "WP_ENVIRONMENT_TYPE": "local" },
	"siteOptions": { "permalink_structure": "/%postname%/" },
	"steps": [
		{ "step": "installTheme", "themeData": { "resource": "wordpress.org/themes", "slug": "leitvia" }, "options": { "activate": true } },
		{ "step": "installPlugin", "pluginData": { "resource": "wordpress.org/plugins", "slug": "leitvia-studio" }, "options": { "activate": true } },
		{ "step": "installPlugin", "pluginData": { "resource": "url", "url": "https://downloads.wordpress.org/plugin/woocommerce.11.2.1.zip" }, "options": { "activate": true } },
		{ "step": "runPHP", "code": "<?php require_once '/wordpress/wp-load.php'; $id = wp_insert_user( array( 'user_login' => 'leitvia-agent', 'display_name' => 'Leitvia agent', 'user_email' => 'agent@example.org', 'user_pass' => wp_generate_password( 32 ), 'role' => 'leitvia_agent' ) ); $created = is_wp_error( $id ) ? $id : WP_Application_Passwords::create_new_application_password( $id, array( 'name' => 'leitvia agent' ) ); if ( is_wp_error( $created ) ) { throw new Exception( $created->get_error_message() ); } wp_mkdir_p( '/leitvia-run' ); file_put_contents( '/leitvia-run/agent-password.txt', $created[0] . \"\n\" );" }
	]
}
```

The versions of WordPress, PHP and WooCommerce are the ones Leitvia is tested with. Leave out the WooCommerce step for a site without a shop. If the agent user cannot be created, the run stops with the error instead of starting a site without a password. Then start the server with an empty folder `run` next to the blueprint; the application password lands in `run/agent-password.txt`:

```sh
npx @wp-playground/cli@latest server --port=9481 --blueprint=blueprint.json --mount-dir ./run /leitvia-run --login
```

- `WP_ENVIRONMENT_TYPE` `local` lets application passwords work without HTTPS. Use it only on a site of your own machine.
- On Windows use `--mount-dir <host> <vfs>` (the colon of `C:` breaks `--mount`) with a Windows path as host (`C:/Users/me/run`, not `/c/Users/me/run`); in Git Bash set `MSYS_NO_PATHCONV=1`, or Git Bash rewrites `/leitvia-run`.
- The site lives in memory and is gone when the server stops. WP-Cron does not run by itself there (call `GET /wp-cron.php` after writes), and every call takes a few seconds.
- Shop: WooCommerce cannot reserve stock on the SQLite database of Playground, so an order of a product with stock management fails with `woocommerce_product_not_enough_stock`. Create test products without `stock`. Placing an order takes up to a minute or more; give browser tests a long timeout.
- `--login` signs you in as `admin` in the browser for the [steps of the person](workflows/new-site.md#steps-of-the-person). In another browser or a script, Playground's `admin` signs in with the password `password`.

## 2. Connect the agent to the site

### Agent user and application password

In the backend open **Leitvia › AI and agents › Agents** (`/wp-admin/admin.php?page=leitvia-studio-ai&tab=agents`):

1. Create an agent. Studio creates a WordPress user with the role for agents and its first application password.
2. Copy the password now; it is shown once. You can create a new one or revoke all of them on the same page.
3. Set how far agents may go on their own in each area (content, corrections, structure, design, products). Plugins, users and settings stay locked for agents.

Every call of the agent runs as this user and is logged under its name. Give each agent a user of its own.

The examples below read the credentials from the environment variable `LEITVIA_AUTH`, the Base64 value of `<login>:<application password>`:

```sh
export LEITVIA_AUTH="$(printf '%s' 'agent-login:abcd efgh ijkl mnop qrst uvwx' | base64)"
```

Keep the password out of files you commit and out of chats.

### MCP server

Leitvia Studio runs the MCP server `leitvia` at `https://example.org/wp-json/leitvia-studio/v1/mcp` (streamable HTTP, revisions 2026-07-28 and 2025-11-25); no other plugin is needed. On a site of a multisite network in a subdirectory the path starts at the site: `https://example.org/club/wp-json/leitvia-studio/v1/mcp`. Replace `example.org` with your site in each example.

To keep the context of the agent small, add the task as `group`: `https://example.org/wp-json/leitvia-studio/v1/mcp?group=build` lists the read tools and those that build pages, `setup` those that set up the site, `maintain` those that maintain content, `read` the read tools alone; `setup,build` combines groups. Without it every tool is listed. The assistant Connect agent of Leitvia Studio fills it in under What for.

A client signs in in one of two ways: with OAuth, where a person agrees in the browser, or with the application password of the agent user as a header.

#### Sign in with OAuth

OAuth needs HTTPS and the setting **Connect over OAuth** under **Leitvia › AI and agents › Agents › Advanced** (on by default). When you add the server, the client opens the page **Connect agent** of the site. Sign in there as an administrator, choose the agent user the client works as and tick write if it may change the site; reading is always included. You can also choose yourself: then the connection reads only, unless an add-on shows change packages for approval in the chat, where you approve them in its view, never the model. A connection as yourself has no refresh token: after an hour you agree again. Every connection is listed under **Connections**, where you close it.

Dynamic client registration (**Allow dynamic client registration** under Advanced) is off by default: Claude and other current clients name themselves by URL (CIMD) and need none. The assistant Connect agent turns it on for ChatGPT and says so. Turn it on yourself only for an older client that registers itself; a site that had it on keeps it on.

- **claude.ai and Claude Desktop:** add a custom connector (Customize, Connectors, Add custom connector) with the address of the MCP server.
- **ChatGPT:** add a custom MCP server with the address and OAuth as authentication. The menus of ChatGPT change often; the help of OpenAI names the current path.
- **VS Code**, in `.vscode/mcp.json`; VS Code asks you to sign in when the server starts:

```json
{
	"servers": {
		"leitvia": { "type": "http", "url": "https://example.org/wp-json/leitvia-studio/v1/mcp" }
	}
}
```

- **Claude Code without a header:** add the server without `--header`, then run `/mcp` in the session and sign in:

```sh
claude mcp add --transport http leitvia https://example.org/wp-json/leitvia-studio/v1/mcp
```

#### Sign in with a header

**Claude Code**, from the project folder:

```sh
claude mcp add --transport http leitvia https://example.org/wp-json/leitvia-studio/v1/mcp --header "Authorization: Basic $LEITVIA_AUTH"
```

This stores the expanded value in your local Claude Code configuration. To keep it in the environment only, use `.mcp.json` in the project:

```json
{
	"mcpServers": {
		"leitvia": {
			"type": "http",
			"url": "https://example.org/wp-json/leitvia-studio/v1/mcp",
			"headers": { "Authorization": "Basic ${LEITVIA_AUTH}" }
		}
	}
}
```

**Codex CLI**, in `~/.codex/config.toml` or `.codex/config.toml` of a trusted project:

```toml
[mcp_servers.leitvia]
url = "https://example.org/wp-json/leitvia-studio/v1/mcp"
env_http_headers = { "Authorization" = "LEITVIA_AUTH_HEADER" }
```

with `export LEITVIA_AUTH_HEADER="Basic $LEITVIA_AUTH"`. Codex starts with `initialize`, which the server answers under 2025-11-25 or the older revision Codex asks for.

**Gemini CLI**, in `~/.gemini/settings.json` or `.gemini/settings.json` of the project:

```json
{
	"mcpServers": {
		"leitvia": {
			"httpUrl": "https://example.org/wp-json/leitvia-studio/v1/mcp",
			"headers": { "Authorization": "Basic $LEITVIA_AUTH" }
		}
	}
}
```

**Cursor**, in `.cursor/mcp.json` of the project or `~/.cursor/mcp.json`:

```json
{
	"mcpServers": {
		"leitvia": {
			"url": "https://example.org/wp-json/leitvia-studio/v1/mcp",
			"headers": { "Authorization": "Basic ${env:LEITVIA_AUTH}" }
		}
	}
}
```

Other agents take the same URL and header in their own MCP configuration. With a paid plan, the account page Fleet on leitvia.com writes this configuration for every site of your team, without storing any access.

The tools of the server carry the names of the abilities with a hyphen: `leitvia-get-contract` for `leitvia/get-contract`. Ask the agent to call it first; the answer names the site (`site.url`), so you see the connection works and points to the right site.

#### What the server offers

- **Prompts:** every skill and workflow of this package except `new-site-operator` (steps of a person on the server) is a prompt, such as `leitvia-page` (in Claude Code `/mcp__leitvia__leitvia-page`), with the version of the installed Leitvia Studio.
- **Resources:** the design contract, the tokens, the patterns (every page in one read), one pattern as `leitvia://pattern/{slug}`, the open change packages and the outline of a page, readable without a tool call.
- **Questions:** under 2026-07-28, a client with form elicitation asks the person before a tool that deletes, removes, rejects or rolls back changes the site. A yes is no approval; changes that need one still land in a change package.
- **Tasks:** `leitvia-apply-recipe`, `leitvia-audit-site` and `leitvia-export` run in the background for a client with the tasks extension; others wait for the result.
- **Views:** an add-on can attach views (MCP Apps) to tools. A client without views gets the same result as text.

The details for agents are in [handbook/mcp.md](handbook/mcp.md).

#### Troubleshooting

- **401 although the password is right:** the host drops the `Authorization` header. Add `CGIPassAuth On` (Apache 2.4.13 or later) or `SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1` to `.htaccess` above the rules of WordPress.
- **The client hangs, or gets everything at once at the end of a stream:** a proxy buffers. nginx follows the header `X-Accel-Buffering: no`, which the server sends. For Apache with PHP-FPM, flush the FastCGI proxy (`flushpackets=on`), turn off `mod_deflate` for the route (`SetEnvIf Request_URI "/wp-json/leitvia-studio/v1/mcp" no-gzip=1`) and `zlib.output_compression`.
- **A task stays `working`:** WP-Cron does not reach the site (loopback blocked or `DISABLE_WP_CRON`). Run the system cron, for example `* * * * * wp cron event run --due-now --path=/path/to/wordpress`, or activate Action Scheduler (it comes with WooCommerce).
- **Claude Code fails under 2026-07-28:** start it once with `MCP_PROTOCOL_NEGOTIATION=legacy claude` to use 2025-11-25, and report the error.
- **`-32022`:** the client asks for a revision the server does not speak; `data.supported` lists the ones it does.
- **The client offers no OAuth sign-in:** the site needs HTTPS, the setting Connect over OAuth must be on, and the connector URL must be the whole path of the MCP server.
- **403 `insufficient_scope`:** the connection may only read. Connect again and allow writing, or give the task to an agent user.

### REST instead of MCP

When your agent has no MCP client, every ability runs over the REST API of WordPress at `/wp-json/wp-abilities/v1/abilities/<name>/run`, with the same user and application password (HTTP Basic auth). Read abilities take GET with the input as query arguments, `leitvia/set-seo-titles` DELETE (destructive and idempotent), the others POST with the body `{"input": {...}}`:

```sh
curl -H "Authorization: Basic $LEITVIA_AUTH" "https://example.org/wp-json/wp-abilities/v1/abilities/leitvia/get-contract/run"
```

`GET /wp-json/wp-abilities/v1/abilities?category=leitvia` lists the abilities with their schemas. The agent handbook explains the method of each ability. Tell the agent to use REST when it has no MCP server `leitvia`; the skills describe both ways.

## 3. Install the skills

The skills link to the handbook at `../../handbook/README.md`, so `handbook` and `workflows` must sit next to the folder that holds the skills. Every way below keeps that layout.

### Claude Code: as a plugin

```sh
claude plugin install leitvia-skills --marketplace cmsadmins/leitvia-skills
```

This needs Claude Code 2.1.292 or later; inside a session, `/plugin install leitvia-skills --marketplace cmsadmins/leitvia-skills` works from 2.1.275. On older versions add the marketplace first:

```sh
claude plugin marketplace add cmsadmins/leitvia-skills
claude plugin install leitvia-skills@leitvia
```

The plugin brings skills, handbook and workflows in one folder. Its skills appear as `/leitvia-skills:leitvia-setup` and so on. `--scope project` turns the plugin on for everyone in the repository. `claude plugin update leitvia-skills@leitvia` fetches a new release.

The plugin also brings the MCP server `leitvia`. When you turn it on, Claude Code asks for the **Site address**: host and path of your site without `https://`, such as `example.org`, or `example.org/club` for WordPress in a subfolder. Change it later under `/config`. Then run `/mcp`, choose `leitvia` and sign in on the page **Connect agent** of the site, as in [Sign in with OAuth](#sign-in-with-oauth). The plugin needs no application password; the site needs HTTPS and permalinks other than Plain, because the address ends in `/wp-json/leitvia-studio/v1/mcp`.

### Codex: as a plugin

```sh
codex plugin marketplace add cmsadmins/leitvia-skills
```

Then open `/plugins` in Codex, choose **Leitvia Skills** and install it. Codex copies the whole package, so skills, handbook and workflows stay side by side. The plugin brings no MCP server: add it in `config.toml` as under [Sign in with a header](#sign-in-with-a-header).

### Every agent: copy the folders

Get the package with `git clone --depth 1 https://github.com/cmsadmins/leitvia-skills.git` or from the release zip, then copy `skills`, `handbook` and `workflows` into the parent folder of the skills folder your agent reads.

| Agent | For one project | For all projects |
|---|---|---|
| Codex CLI | `.agents/skills/` | `~/.agents/skills/` |
| Gemini CLI | `.agents/skills/` or `.gemini/skills/` | `~/.agents/skills/` or `~/.gemini/skills/` |
| Cursor | `.agents/skills/`, `.cursor/skills/` or `.claude/skills/` | `~/.agents/skills/` or `~/.cursor/skills/` |
| GitHub Copilot | `.agents/skills/`, `.github/skills/` or `.claude/skills/` | `~/.agents/skills/` or `~/.copilot/skills/` |
| Antigravity CLI | `.agents/skills/` | `~/.gemini/antigravity-cli/skills/` |
| Claude Code without the plugin | `.claude/skills/` | `~/.claude/skills/` |

One copy in `.agents/` serves Codex CLI, Gemini CLI, Cursor, GitHub Copilot and Antigravity CLI in a project:

```sh
mkdir -p .agents
cp -r leitvia-skills/skills leitvia-skills/handbook leitvia-skills/workflows .agents/
```

For all projects use `~/.agents/` in the same way. For Claude Code without the plugin:

```sh
mkdir -p ~/.claude
cp -r leitvia-skills/skills leitvia-skills/handbook leitvia-skills/workflows ~/.claude/
```

An operator with many sites can keep one copy per site project instead, for example `<project>/.claude/skills`, `<project>/.claude/handbook` and `<project>/.claude/workflows` for Claude Code (`cp -r leitvia-skills/skills leitvia-skills/handbook leitvia-skills/workflows <project>/.claude/`). The agent started in that project reads only that copy, so each site keeps the version of the skills it was built with, and an update is one copy per project.

Installers that take single skill folders, such as `npx skills add`, leave out `handbook` and `workflows`; copy those two next to the skills folder afterwards. Restart the agent after copying; it lists the skills by name, for example `leitvia-setup`.

## 4. First task

Name the task and the site; the agent picks the skill from its description. Start with a read: "Call leitvia/get-contract on https://example.org and tell me what the site offers." For a longer task point it to a workflow, for example: "Follow workflows/new-site.md for https://example.org, mode package." With the Claude Code plugin the workflows lie in the plugin folder, `~/.claude/plugins/cache/leitvia/leitvia-skills/<version>/workflows/`; `claude plugin list` shows the version.

Each workflow asks for the mode at the start:

- **package:** every write of the task goes into one change package, whatever the autonomy levels allow. Nothing changes on the site until a person reviews the package in **Leitvia › AI and agents › Inbox** (block diff and preview) and applies it.
- **direct:** only with a person present; the autonomy levels of the site decide what goes live, and with the default levels new pages, header, footer and navigation stay drafts the person publishes. Legal texts, prices, slugs and organization data still wait in a package for a person. Unattended runs always use mode package.

## WordPress standards

Leitvia supports the standards WordPress sets for AI agents and will keep supporting them: the skills of [WordPress/agent-skills](https://github.com/WordPress/agent-skills), the Abilities API with its REST routes under `/wp-json/wp-abilities/v1` and the default server of the MCP Adapter. An agent that only has the WordPress skills works on a Leitvia site through these, see [REST instead of MCP](#rest-instead-of-mcp). The [developer guide](https://leitvia.com/docs/developers/) on leitvia.com shows these calls with real answers.

The skills of this package add to the WordPress skills. On a Leitvia site the Leitvia abilities come before the WordPress skills `wp-patterns`, `wp-block-themes`, `wp-wpcli-and-ops` and the coming `wp-custom-fields`, and the agent never writes files in the theme `leitvia`; every skill here says so. Pages, templates, parts and menus come from patterns and abilities. Work of a developer that no ability can replace (workflows of `wp-block-themes` and `wp-patterns`) goes only into the child theme `leitvia-child`, whose patterns follow the contract; an agent adds there at most small site styles for the look of a pattern. Leitvia Pro makes it the active theme by default, without Pro a person switches to it; Leitvia Studio carries over Global Styles and customized templates. A custom block goes into a plugin of its own, built from [Leitvia Block Starter](https://github.com/cmsadmins/leitvia-block-starter), never into the theme or the child theme; agents build it with the WordPress skill `wp-block-development`. Post types, fields, relations and settings come from `leitvia/define-content-type`, never from `register_post_meta()` in code: [coming from the WordPress skills](skills/leitvia-setup/references/content-model.md#coming-from-the-wordpress-skills). A setting of a plugin or add-on is registered with `leitvia_studio_register_settings_section()` on the action `leitvia_studio_register_settings`, read with `leitvia_setting( 'section.field' )` and written from code with `leitvia_set_setting()` or `leitvia_set_settings()`, never with `register_setting()` or `update_option()` of its own: [settings in code](skills/leitvia-setup/references/settings.md). Core preset slugs that agents know from the default themes, such as the colors `base` and `contrast` or spacing `50`, are mapped to the roles of the Leitvia design contract. The table is in `design.md` of the theme and in `coreAliases` of its `leitvia-contract.json`.

## Privacy

Leitvia Studio and these skills send no site content to anyone. For an OAuth client named by URL (CIMD), Studio fetches that document from the host of the client. The agent reads content of your site (texts, settings, image addresses) and sends it to the provider of the AI model the agent uses, which you choose and configure in the agent. Check that provider's terms before you connect a site with personal data, and give the agent user only the autonomy you want. Images go to an AI service only through the AI plugin of WordPress and after the person agreed at the checkpoint.

## Limits

- No plugins, users, themes or WordPress settings: the area `admin` stays locked for agents. Installing plugins, switching the theme and changing settings are checkpoints for a person.
- No SQL, no WP-CLI and no REST routes of WordPress core from a skill, not even for reading; only the abilities of Leitvia Studio and the public pages of the site.
- Automated checks find a part of the barriers of a site, not all. The skills never call a site accessible or compliant.
- Working on several sites at once and moving changes from a staging site to the live site are part of Leitvia Pro and not in this package.

## Documentation and license

Documentation: https://leitvia.com/docs/ (for developers: https://leitvia.com/docs/developers/)

GPL 2.0 or later, like the theme and the plugin; see `LICENSE`. Made by CMS ADMINS.
