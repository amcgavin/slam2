import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const CS2_APP_ID = "730";
const CS2_FOLDER_NAME = "Counter-Strike Global Offensive";

export function findCs2InstallDir(): string | null {
  const steamPath = getSteamInstallPath();
  if (!steamPath) return null;

  const libraries = getSteamLibraries(steamPath);

  for (const lib of libraries) {
    const cs2Path = path.join(lib, "steamapps", "common", CS2_FOLDER_NAME);

    if (fs.existsSync(cs2Path)) {
      return cs2Path;
    }
  }

  return null;
}

function getSteamInstallPath(): string | null {
  try {
    const output = execSync(
      `reg query "HKCU\\Software\\Valve\\Steam" /v SteamPath`,
      { encoding: "utf8" },
    );

    const match = output.match(/SteamPath\s+REG_SZ\s+(.+)/);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

function getSteamLibraries(steamPath: string): string[] {
  const libraryFile = path.join(steamPath, "steamapps", "libraryfolders.vdf");

  if (!fs.existsSync(libraryFile)) {
    return [steamPath];
  }

  const content = fs.readFileSync(libraryFile, "utf8");
  const libraries = new Set<string>();

  // Always include main Steam path
  libraries.add(steamPath);

  // Match "path" "X:\\SteamLibrary"
  const regex = /"path"\s*"([^"]+)"/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    libraries.add(match[1].replace(/\\\\/g, "\\"));
  }

  return [...libraries];
}
