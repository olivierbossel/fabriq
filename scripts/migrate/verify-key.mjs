// Checks that a signature made by `tauri signer sign` matches the updater's public key: what an installed timbr does
// before it installs an update.   node verify-key.mjs <file> <tauri.conf.json>
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";

const [file, conf] = process.argv.slice(2);
const line = (text, n) => Buffer.from(Buffer.from(text.trim(), "base64").toString("utf8").split("\n")[n], "base64");
// minisign: algorithm (2 bytes), key id (8), then the key (32) or the signature (64).
const key = line(JSON.parse(readFileSync(conf, "utf8")).plugins.updater.pubkey, 1);
const signature = line(readFileSync(`${file}.sig`, "utf8"), 1);
const data = readFileSync(file);
const signed = signature.subarray(0, 2).toString() === "ED" ? createHash("blake2b512").update(data).digest() : data;
const ed25519 = createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), key.subarray(10)]), format: "der", type: "spki" });
const ok = key.subarray(2, 10).equals(signature.subarray(2, 10)) && verify(null, signed, ed25519, signature.subarray(10));
process.exit(ok ? 0 : 1);
