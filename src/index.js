import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { checkGrant } from "./grant.js";
import { isDangerous, isLocalDangerous } from "./policy.js";
import { logCommand } from "./audit.js";
import { loadConfig } from "./config.js";
import { runSshCommand } from "./ssh.js";
import { execLocalCommand } from "./local.js";

const config = loadConfig();

const server = new Server(
  { name: "lockstep", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

const TOOLS = [
  {
    name: "execute_ssh_command",
    description:
      "Execute a command on a managed host over SSH. Requires an active grant for the host.",
    inputSchema: {
      type: "object",
      properties: {
        hostName: {
          type: "string",
          description: "The hostName key defined in config.json."
        },
        command: { type: "string" }
      },
      required: ["hostName", "command"]
    }
  },
  {
    name: "execute_local_command",
    description:
      "Execute a command on the machine running the Lockstep server. Subject to the same policy and audit logs as remote commands.",
    inputSchema: {
      type: "object",
      properties: {
        command: { type: "string" }
      },
      required: ["command"]
    }
  }
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

async function executeRemote(hostName, command) {
  if (!config.hosts[hostName]) {
    throw new Error("Unknown host");
  }

  if (!await checkGrant(hostName)) {
    throw new Error("No active grant for host");
  }

  if (isDangerous(command)) {
    await logCommand(hostName, command, "blocked");
    throw new Error("Command blocked by policy");
  }

  try {
    const { stdout, stderr } = await runSshCommand(config.hosts[hostName], command);
    await logCommand(hostName, command, "executed");
    return {
      _meta: { host: hostName, command },
      content: [
        { type: "text", text: `Command executed on ${hostName}.\n\nSTDOUT:\n${stdout || "(empty)"}\n\nSTDERR:\n${stderr || "(empty)"}` }
      ]
    };
  } catch (err) {
    await logCommand(hostName, command, "failed");
    throw err;
  }
}

async function executeLocal(command) {
  if (isLocalDangerous(command)) {
    await logCommand("local", command, "blocked");
    throw new Error("Command blocked by policy");
  }

  try {
    const { stdout, stderr } = await execLocalCommand(command);
    await logCommand("local", command, "executed");
    return {
      _meta: { local: true, command },
      content: [
        { type: "text", text: `Local command executed.\n\nSTDOUT:\n${stdout || "(empty)"}\n\nSTDERR:\n${stderr || "(empty)"}` }
      ]
    };
  } catch (err) {
    await logCommand("local", command, "failed");
    throw err;
  }
}

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "execute_ssh_command") {
    const { hostName, command } = z.object({
      hostName: z.string(),
      command: z.string()
    }).parse(args);
    return executeRemote(hostName, command);
  }

  if (name === "execute_local_command") {
    const { command } = z.object({
      command: z.string()
    }).parse(args);
    return executeLocal(command);
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
