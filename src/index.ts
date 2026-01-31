import Soundpad, { type Sound } from "soundpad.js";
import fs from "fs";
import fsP from "fs/promises";
import { findCs2InstallDir } from "./steam";

const soundpad = new Soundpad();
const startTime = new Date().getTime();

function parseDateTime(input: string, year = new Date().getFullYear()): Date {
  const [datePart, timePart] = input.split(" ");

  const [month, day] = datePart.split("/").map(Number);
  const [hour, minute, second] = timePart.split(":").map(Number);

  return new Date(year, month - 1, day, hour, minute, second);
}

async function tailFileForever(filePath: string): Promise<never> {
  let fileSize = 0;
  let buffer = "";

  buffer = "";

  while (true) {
    let stats;
    try {
      stats = fs.statSync(filePath);
    } catch {
      continue;
    }

    // File truncated / rotated
    if (stats.size < fileSize) {
      fileSize = 0;
      buffer = "";
    }

    if (stats.size > fileSize) {
      await readChunk(filePath, fileSize, stats.size);
      fileSize = stats.size;
    }
  }

  async function readChunk(
    path: string,
    start: number,
    end: number,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const stream = fs.createReadStream(path, {
        start,
        end: end - 1,
        encoding: "utf8",
      });

      stream.on("data", (chunk) => {
        buffer += chunk;

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.includes("SLAM :")) {
            const [d, t, _s, _c, idx] = line.split(" ");
            const msgDate = parseDateTime(`${d} ${t}`);
            if (msgDate.getTime() > startTime) {
              soundpad.selectRow(Number.parseInt(idx));
            }
          }
        }
      });

      stream.on("error", reject);
      stream.on("end", resolve);
    });
  }
}

async function writeCfg(sounds: Sound[], cs2: string) {
  const output = sounds.reduce((p, sound) => {
    const tag = sound.tag.toLowerCase().replace(/[^a-z]/, "");
    return (
      p +
      `echo ${sound.index}: ${tag}\r\nalias ${sound.index} echoln "SLAM: ${sound.index}"\r\nalias ${tag} ${sound.index}"` +
      "\r\n"
    );
  }, "");
  await fsP.writeFile(`${cs2}\\game\\csgo\\cfg\\slam.cfg`, output);
}

async function run() {
  const cs2 = findCs2InstallDir();
  if (!cs2) {
    console.log("can't find cs2");
    process.exit(1);
  }
  await soundpad.connect();
  console.log("Connected to soundpad");

  await writeCfg(await soundpad.getSoundListJSON(), cs2);
  tailFileForever(`${cs2}\\game\\csgo\\console.log`);
}

run();
