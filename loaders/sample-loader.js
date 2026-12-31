function gw_loadFile(filePath) {
    return fetch(filePath)
        .then(response => {
            if (!response.ok) {
                throw new Error(
                    "Failed to load project file: HTTP " +
                    response.status
                );
            }

            return response.text();
        });
}

window.onload = async function() {
    const params = new URLSearchParams(window.location.search);

    let projectToLoad = "";

    // Sample-based project loading
    if (params.has("sample")) {
        const sample = params.get("sample");

        if (sample) {
            projectToLoad = "./samples/" + sample + ".gw1";
        }
    }

    // Location-based project loading
    else if (params.has("loc")) {
        projectToLoad = params.get("loc");
    }

    // Load project
    if (projectToLoad.length > 1) {
        try {
            const fileContent = await gw_loadFile(projectToLoad);

            if (!fileContent) {
                throw new Error("Project file is empty.");
            }

            gw_loadProjectFile(fileContent);

        } catch (error) {
            console.error("Project loading failed:", error);
        }
    }
};