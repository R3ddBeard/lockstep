import { isDangerous } from "../src/policy.js";

test("blocks dangerous commands", () => {
  if (!isDangerous("rm -rf /")) throw new Error("should block");
  if (isDangerous("ls -la")) throw new Error("should allow");
});
