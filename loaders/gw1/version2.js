/**
 * gw1-export.js: project object -> .gw1 file (a ZIP archive)
 *
 * Node:     npm install jszip
 *           const { exportGW1 } = require("./gw1-export");
 * Browser:  load JSZip first, then this file; exportGW1 is a global.
 *
 * exportGW1(project) resolves to a Uint8Array. Only metadata.title is required:
 *
 * {
 *   metadata: { title, creator, template, remix, "remix-from", "project-id", created, modified },
 *   settings: { general: {...}, editor: {...}, canvas: {...} },
 *   cabinet: {
 *     "entrance-script": "files/main.js",
 *     files:  [{ path: "files/main.js", content: "..." }],
 *     images: [{ name: "a.png", data: Uint8Array | ArrayBuffer | Blob }],  // path optional
 *     sounds: [{ name: "b.mp3", data: ... }],                              // path optional
 *     extensions: []
 *   },
 *   package: { NAME, TARGET, BUILD_TO_RAW, ... },
 *   extraFiles: [{ path, data }]   // optional, any other files to keep in the archive
 * }
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("jszip"));
  } else {
    Object.assign(root, factory(root.JSZip));
  }
})(typeof self !== "undefined" ? self : this, function (JSZip) {
  "use strict";

  const DEFAULT_SETTINGS = {
    general: {
      language: "javascript",
      encoding: "utf-8",
      "default-tab": "files/main.js",
      "do-autosave": true,
    },
    editor: {
      theme: "dark",
      font: "Sometype Mono",
      "font-size": 14,
      "tab-size": 4,
      "word-wrap": false,
      "line-numbers": true,
      "auto-indent": true,
    },
    canvas: { width: 800, height: 800, resizable: false },
  };

  // Python-style timestamp, as in the original: 2026-12-27T20:31:40.103000+00:00
  const timestamp = () => new Date().toISOString().replace("Z", "000+00:00");

  function uuid() {
    if (globalThis.crypto && globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 3) | 8).toString(16);
    });
  }

  const toJSON = (obj) => JSON.stringify(obj, null, 4);

  function checkSingleLine(key, value) {
    if (/[\r\n]/.test(String(value))) throw new Error(`"${key}" cannot contain a line break`);
  }

  // settings.cfg: strings are bare unless a bare value would be read back wrongly
  function cfgValue(key, value) {
    checkSingleLine(key, value);
    if (typeof value !== "string") return String(value);
    const needsQuotes = value === "" || /\s|^"|^(true|false|-?\d+(\.\d+)?)$/.test(value);
    return needsQuotes ? JSON.stringify(value) : value;
  }

  function buildCfg(settings) {
    return Object.entries(settings)
      .map(([section, values]) => {
        const lines = Object.entries(values).map(([k, v]) => `${k} = ${cfgValue(k, v)}`);
        return [`[${section}]`, ...lines].join("\n") + "\n";
      })
      .join("\n");
  }

  // package.mk: strings are always quoted
  function buildMk(pkg) {
    return Object.entries(pkg)
      .map(([k, v]) => {
        checkSingleLine(k, v);
        return `${k} = ${typeof v === "string" ? JSON.stringify(v) : v}\n`;
      })
      .join("");
  }

  function checkPath(path) {
    const parts = String(path).split("/");
    if (parts.some((p) => p === "" || p === "." || p === "..") || path.includes("\\")) {
      throw new Error(`Invalid path inside project: "${path}"`);
    }
    return path;
  }

  async function exportGW1(project) {
    if (!project || !project.metadata || !project.metadata.title) {
      throw new Error("project.metadata.title is required");
    }

    const now = timestamp();
    const m = project.metadata;
    const metadata = {
      doctype: "gw1",
      docversion: 2,
      title: m.title,
      creator: "gw_user",
      template: null,
      remix: false,
      "remix-from": null,
      "project-id": uuid(),
      created: now,
      modified: now,
      ...m,
    };

    const folder = metadata.title.trim().replace(/[\s/\\:*?"<>|]+/g, "_");
    checkPath(folder);

    // Merge per section so you can override single values
    const settings = {};
    const given = project.settings || {};
    for (const section of new Set([...Object.keys(DEFAULT_SETTINGS), ...Object.keys(given)])) {
      settings[section] = { ...DEFAULT_SETTINGS[section], ...given[section] };
    }

    const pkg = {
      NAME: metadata.title,
      TARGET: `${folder}.html`,
      BUILD_TO_RAW: false,
      GENERATE_HTML: true,
      INCLUDE_SOURCE: true,
      INCLUDE_ASSETS: true,
      MIN_GEARWORKS_VERSION: "1.2.0",
      ...project.package,
    };

    const zip = new JSZip();
    const used = new Set();
    const add = (path, data) => {
      checkPath(path);
      if (used.has(path)) throw new Error(`Two entries use the path "${path}"`);
      used.add(path);
      zip.file(`${folder}/${path}`, data, { createFolders: false });
    };

    const cab = project.cabinet || {};
    const files = cab.files || [{ path: "files/main.js", content: "" }];
    const entrance = cab["entrance-script"] || (files[0] && files[0].path);
    if (!files.some((f) => f.path === entrance)) {
      throw new Error(`Entrance script "${entrance}" is not in cabinet.files`);
    }

    const assetPaths = (list, dir) =>
      (list || []).map((a, i) => {
        if (!a.name || a.data == null || typeof a.data === "string") {
          throw new Error(`Each entry in cabinet.${dir} needs a name and binary data`);
        }
        return { name: a.name, path: a.path || `${dir}/${i}_${a.name}`, data: a.data };
      });
    const images = assetPaths(cab.images, "images");
    const sounds = assetPaths(cab.sounds, "sounds");
    const index = ({ name, path }) => ({ name, path });

    const { "entrance-script": _e, files: _f, images: _i, sounds: _s, extensions, ...otherCab } = cab;
    const cabinet = {
      "entrance-script": entrance,
      files: files.map((f) => f.path),
      images: images.map(index),
      sounds: sounds.map(index),
      extensions: extensions || [],
      ...otherCab,
    };

    add("project.json", toJSON({
      doctype: "gw1",
      docversion: metadata.docversion,
      metadata: "metadata.json",
      settings: "settings.cfg",
      cabinet: "cabinet.json",
      package: "package.mk",
    }));
    add("metadata.json", toJSON(metadata));
    add("cabinet.json", toJSON(cabinet));
    add("settings.cfg", buildCfg(settings));
    add("package.mk", buildMk(pkg));
    files.forEach((f) => add(f.path, f.content || ""));
    [...images, ...sounds].forEach((a) => add(a.path, a.data));
    (project.extraFiles || []).forEach((f) => add(f.path, f.data));

    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }

  return { exportGW1 };
});

/**
 * gw1-import.js: .gw1 file -> project object (the shape exportGW1 accepts)
 *
 * Node:     npm install jszip
 *           const { importGW1 } = require("./gw1-import");
 *           const project = await importGW1(fs.readFileSync("game.gw1"));
 * Browser:  load JSZip first, then this file.
 *           const project = await importGW1(fileInput.files[0]);
 *
 * Text files come back as strings, images and sounds as Uint8Array.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("jszip"));
  } else {
    Object.assign(root, factory(root.JSZip));
  }
})(typeof self !== "undefined" ? self : this, function (JSZip) {
  "use strict";

  function parseValue(raw) {
    if (raw.length > 1 && raw.startsWith('"') && raw.endsWith('"')) {
      try {
        return JSON.parse(raw);
      } catch {
        return raw.slice(1, -1); // e.g. a lone backslash written by another tool
      }
    }
    if (raw === "true") return true;
    if (raw === "false") return false;
    if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
    return raw;
  }

  // "key = value" lines; [section] headers create nested objects
  function parseConfig(text) {
    const result = {};
    let target = result;
    for (const line of text.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#") || t.startsWith(";")) continue;
      const section = t.match(/^\[(.+)\]$/);
      if (section) {
        target = result[section[1]] = {};
        continue;
      }
      const eq = t.indexOf("=");
      if (eq === -1) throw new Error(`Cannot parse config line: "${line}"`);
      target[t.slice(0, eq).trim()] = parseValue(t.slice(eq + 1).trim());
    }
    return result;
  }

  async function importGW1(input) {
    const zip = await JSZip.loadAsync(input);

    // The project lives in one top-level folder; find it by its project.json
    const manifests = Object.keys(zip.files).filter((n) => /^([^/]+\/)?project\.json$/.test(n));
    if (manifests.length !== 1) throw new Error("Not a .gw1 file: expected one project.json");
    const root = manifests[0].slice(0, -"project.json".length);

    const used = new Set();
    const read = async (path, type) => {
      const entry = zip.file(root + path);
      if (!entry) throw new Error(`Missing file in project: ${path}`);
      used.add(root + path);
      return entry.async(type);
    };
    const readJSON = async (path) => JSON.parse(await read(path, "string"));

    const manifest = await readJSON("project.json");
    if (manifest.doctype !== "gw1") throw new Error(`Unsupported doctype: ${manifest.doctype}`);
    if (manifest.docversion !== 2) throw new Error(`Unsupported docversion: ${manifest.docversion}`);

    const metadata = await readJSON(manifest.metadata);
    const cabinet = await readJSON(manifest.cabinet);
    const settings = parseConfig(await read(manifest.settings, "string"));
    const pkg = parseConfig(await read(manifest.package, "string"));

    const loadAssets = (list) =>
      Promise.all((list || []).map(async (a) => ({ ...a, data: await read(a.path, "uint8array") })));

    const project = {
      metadata,
      settings,
      cabinet: {
        ...cabinet,
        files: await Promise.all(
          (cabinet.files || []).map(async (path) => ({ path, content: await read(path, "string") }))
        ),
        images: await loadAssets(cabinet.images),
        sounds: await loadAssets(cabinet.sounds),
        extensions: cabinet.extensions || [],
      },
      package: pkg,
    };

    // Keep anything not listed above (such as extension files) so it isn't lost
    const extras = Object.values(zip.files).filter(
      (f) => !f.dir && f.name.startsWith(root) && !used.has(f.name)
    );
    project.extraFiles = await Promise.all(
      extras.map(async (f) => ({ path: f.name.slice(root.length), data: await f.async("uint8array") }))
    );

    return project;
  }

  return { importGW1 };
});