import fs from "fs";
const t = fs.readFileSync("docs/prompts/shorts-endcards-spec.md", "utf8");
fs.mkdirSync("docs/prompts/spec", { recursive: true });
let cur = null, buf = [];
const flush = () => cur && fs.writeFileSync(`docs/prompts/spec/s${cur}.md`, buf.join("\n") + "\n");
for (const line of t.split("\n")) {
  const m = line.match(/^##\s+(\d+)\./);
  if (m) { flush(); cur = m[1]; buf = []; }
  if (cur) buf.push(line);
}
flush();
