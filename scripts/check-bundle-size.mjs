import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const assets = join("dist", "assets");
const files = readdirSync(assets).filter((file) => file.endsWith(".js"));
const management = files.find((file) => file.startsWith("canal-"));
const scene = files.find((file) => file.startsWith("CanalScene-"));

if (!management) throw new Error("Missing management entry chunk.");
if (!scene) throw new Error("Missing lazy Canal scene chunk; Phaser must not enter the management bundle.");
const managementBytes = statSync(join(assets, management)).size;
const managementBudget = 450_000;
if (managementBytes > managementBudget) {
  throw new Error(`Management entry is ${managementBytes} B; budget is ${managementBudget} B. Keep Phaser behind a dynamic import.`);
}

console.log(`Management entry ${management}: ${managementBytes} B within ${managementBudget} B budget.`);

const game = files.find(file => file.startsWith("game-"));
if (!game) throw new Error("Missing pixel game entry.");
const gameBytes = statSync(join(assets, game)).size;
if (gameBytes > 150000) throw new Error(`Pixel game entry is ${gameBytes} B; budget is 150000 B.`);
console.log(`Pixel game entry: ${gameBytes} B within 150000 B budget.`);
