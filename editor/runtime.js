// ========================================
// PROJECT EXECUTION
// ========================================

function gw_getSandboxAssets() {

    return {

        images: gw_cabinet.imageNames.map((name, index) => ({
            name: name,
            url: gw_cabinet.imageUrls[index]
        })),

        sounds: gw_cabinet.soundNames.map((name, index) => ({
            name: name,
            url: gw_cabinet.soundUrls[index]
        }))

    };

}

function gw_run() {
    tutorialRecordRun();

    gw_sandboxStop();

    const source = editor.getValue();
    const assets = gw_getSandboxAssets();

    return gw_sandboxStart(source, assets);

}

// ========================================
// STOPPING
// ========================================

function gw_stop() {
    tutorialRecordStop();

    gw_sandboxStop();

}
