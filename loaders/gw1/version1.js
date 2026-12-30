// Reading files only. This uses the old single-text-file format.

// Old single-text-file format, so earlier saves still open
function gw_readLegacyProject(text) {
    if (!text.startsWith("⇇!DOCTYPE⇔gw1⇉") || !text.includes("⇇END⇉")) {
        throw new Error("Not a Gearworks project file");
    }
    const txt = text.replaceAll("↯", "#").replaceAll("↴", "\n");
    const result = { project: null, title: "", code: "", images: [], sounds: [], extensionTexts: [] };

    for (const [, tag, body = ""] of txt.matchAll(/⇇([^⇔⇉]+)(?:⇔([^⇉]*))?⇉/g)) {
        const parts = body.split("⇔");
        const asset = { name: parts[0], url: parts.slice(1).join("⇔") };
        if (tag === "TITLE") result.title = parts[0];
        else if (tag === "JSCONTENT") result.code = body;
        else if (tag === "IMAGE") result.images.push(asset);
        else if (tag === "SOUND") result.sounds.push(asset);
        else if (tag === "XTEN") result.extensionTexts.push(body);
    }
    return result;
}