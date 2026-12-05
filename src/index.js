import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { checkGrant } from "./grant.js";
import { isDangerous } from "./policy.js";
import { logCommand } from "./audit.js";
import { loadConfig } from "./config.js";

const config = loadConfig();

const server = new Server(
  { name: "lockstep", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler("tools/list", async () => ({
  tools: [
    {
      name: "execute_ssh_command",
      description: "Execute a command on a managed host",
      inputSchema: {
        type: "object",
        properties: {
          hostName: { type: "string" },
          command: { type: "string" }
        },
        required: ["hostName", "command"]
      }
    }
  ]
}));

server.setRequestHandler("tools/call", async (request) => {
  const { hostName, command } = z.object({
    hostName: z.string(),
    command: z.string()
  }).parse(request.params.arguments);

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

  // TODO: actual ssh2 execution
  await logCommand(hostName, command, "executed");
  return {
    content: [{ type: "text", text: `Executed on ${hostName}: ${command}` }]
  };
});

const transport = new StdioServerTransport();
await server.connect(transport);
