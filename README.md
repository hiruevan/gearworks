# Gear Works

**A creative JavaScript programming environment built to help the next generation of developers create, experiment, and learn.**

[![Website](https://img.shields.io/badge/Website-gearworks.org-orange)](https://gearworks.org)
[![Version](https://img.shields.io/badge/Version-1.2.2-orange)](https://github.com/hiruevan/gearworks)
[![Language](https://img.shields.io/badge/Language-JavaScript-yellow)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

**Website:** https://gearworks.org  
**Repository:** https://github.com/hiruevan/gearworks  
**Sandbox:** https://sandbox.gearworks.org  
**Sandbox Repository:** https://github.com/hiruevan/gearworks-sandbox

---

## About

Gear Works is a free, creativity-driven JavaScript programming and learning platform designed primarily for middle and high school students.

Inspired by beginner-friendly programming environments such as MIT Scratch, Gear Works aims to bridge the gap between block-based programming and traditional software development. Instead of limiting users to predefined programming blocks, Gear Works provides an accessible environment for writing and executing real JavaScript.

The platform combines a browser-based code editor, project management, asset handling, documentation, tutorials, and an extensible programming environment.

Gear Works is built around a simple idea: **programming should be about creating things.**

Whether someone wants to build a game, experiment with animation, or learn the fundamentals of JavaScript, Gear Works provides the tools to get started.

## Features

### Browser-Based Code Editor

Gear Works includes an integrated JavaScript development environment powered by Ace Editor.

Features include:

- JavaScript syntax highlighting.
- Configurable editor text size.
- Integrated programming console.
- Error and warning reporting.
- Built-in documentation.
- Project upload and download.
- Asset management.
- Fullscreen support.

Everything runs directly in the browser, without requiring users to install a traditional development environment.

### Creative Programming

Gear Works provides a programming environment designed for interactive and visual projects.

Users can create:

- Games and interactive experiences.
- Canvas-based graphics.
- Animations and sprites.
- Custom interfaces.
- Sound-based projects.
- Interactive simulations.

The environment combines standard JavaScript and Canvas APIs with additional Gear Works functionality.

### Isolated Project Execution

Gear Works uses a separate sandbox to execute user-created JavaScript projects.

Rather than executing project code directly inside the editor, the editor communicates with a dedicated sandbox hosted separately from the main website.

The sandbox uses a Web Worker to execute project code independently of the editor interface.

This architecture helps prevent problematic projects from directly interfering with the editor.

The execution environment includes:

- Dedicated project workers.
- OffscreenCanvas rendering.
- JavaScript syntax validation using Acorn.
- Runtime error reporting.
- Execution monitoring and heartbeat detection.
- Project termination when execution becomes unresponsive.
- Allocation budgeting to limit excessive resource consumption.
- Restricted resource access through Content Security Policy.

The sandbox is designed to improve execution isolation and reliability. It should not be considered a guarantee against every possible security vulnerability or denial-of-service condition.

**Sandbox repository:** https://github.com/hiruevan/gearworks-sandbox

### Project Management

Gear Works uses its own project format: `.gw1`.

Projects can contain:

- Project metadata.
- JavaScript source files.
- Project settings.
- Images.
- Sounds.
- Extensions.
- Additional project files.

Projects can be downloaded and uploaded directly through the editor.

The current project format uses a ZIP-based container, allowing project files and assets to be organized together. Older legacy `.gw1` projects are also supported by the project loader.

### Asset Cabinet

Projects can include their own images and sounds.

The asset cabinet allows users to import, preview, download, and remove project assets without manually managing external file paths.

Assets are made available to project code through the Gear Works programming API.

### Extensions

Gear Works includes an Extension Creation Interface (ECI) for creating custom editor extensions.

Extensions use the `.gwx` format and can contain:

- Extension name.
- Author information.
- Description.
- Custom color.
- JavaScript code.
- Documentation.

Extensions provide a way to expand the editor and introduce additional functionality.

Extensions are experimental. Because extension code executes within the editor environment, only load extensions from sources you trust.

### Tutorials and Documentation

Gear Works includes an integrated learning system with tutorials and programming documentation.

Available learning materials include:

- Written tutorials.
- Starter projects.
- Completed example projects.
- Video lessons.
- Video subtitles.
- Programming API documentation.

Tutorial topics include:

- Getting Started.
- Object-Based Programming.
- Spritesheet Animation.
- Tile-Based Game Development.

---

## Programming in Gear Works

Gear Works exposes several predefined objects and functions to projects.

### The Project Loop

The `forever()` function is the primary execution loop.

```javascript
function forever() {
    // Code executed repeatedly.
}
```

It is called repeatedly while the project is running and is useful for animations, game logic, and continuously updated graphics.

### Drawing

The `draw` object provides access to the Canvas 2D rendering context, along with additional Gear Works drawing functionality.

For example:

```javascript
function forever() {
    draw.background("black");

    draw.fillStyle = "orange";
    draw.fillRect(100, 100, 50, 50);
}
```

Images can also be drawn using project assets:

```javascript
draw.image("player.png", 100, 100);
```

Standard Canvas 2D methods and properties are also available.

### Gear Works API

The `gearWorks` object provides functionality specific to the Gear Works environment.

| Method | Description |
|---|---|
| `gearWorks.log(message)` | Writes a message to the editor console. |
| `gearWorks.warn(message)` | Writes a warning to the editor console. |
| `gearWorks.error(message)` | Reports an error and terminates project execution. |
| `gearWorks.clear()` | Clears the editor console. |
| `gearWorks.url(name)` | Retrieves a project asset. |
| `gearWorks.playSound(name, repeat)` | Plays a project sound, optionally looping it. |
| `gearWorks.morph(...)` | Changes canvas resolution and corner radii. |

Example:

```javascript
gearWorks.log("Hello, Gear Works!");
gearWorks.warn("This is a warning.");
```

### Input

Projects can access mouse and keyboard input.

The `mouse` object provides the current mouse coordinates:

```javascript
mouse.x
mouse.y
```

The `keyboard` array contains the keys currently being held.

```javascript
function forever() {
    if (keyboard.includes("ArrowUp")) {
        // Move upward.
    }

    if (keyboard.includes(" ")) {
        // Space bar is pressed.
    }
}
```

For complete API documentation, visit the [Gear Works Developer Documentation](https://gearworks.org/developers).

---

## Architecture

Gear Works consists of two primary components:

1. **Gear Works Editor** – The main website and development environment.
2. **Gear Works Sandbox** – The isolated project execution environment.

### Editor

The editor is responsible for:

- Code editing.
- Project management.
- Asset management.
- Extensions.
- Documentation.
- Tutorials.
- User interface and controls.

### Sandbox

The sandbox is responsible for:

- Project execution.
- Canvas rendering.
- Keyboard and mouse input.
- Audio playback.
- Error reporting.
- Execution monitoring.
- Project termination.

### Execution Flow

The general execution process is:

1. A user writes JavaScript in the Gear Works editor.
2. The editor collects the project source code and assets.
3. The editor communicates with the sandbox through `postMessage`.
4. The sandbox initializes an authenticated session.
5. The project is transferred to a dedicated Web Worker.
6. Acorn validates the project's JavaScript syntax.
7. The worker executes the project.
8. Canvas, input, audio, and console messages are handled through the sandbox runtime.
9. The sandbox monitors execution and reports errors to the editor.

This separation allows the editor and project execution environment to operate independently.

For more information about the execution architecture, see the [Sandbox Repository](https://github.com/hiruevan/gearworks-sandbox).

---

## Technology

Gear Works is primarily a client-side web application.

### Frontend

- HTML
- CSS
- JavaScript
- Canvas API
- Ace Editor
- jQuery

### Execution Environment

- Web Workers
- OffscreenCanvas
- Acorn JavaScript Parser
- Content Security Policy
- Browser messaging APIs

### Development Server

The repository includes a lightweight FastAPI development server.

It provides:

- Local website hosting.
- Static file serving.
- Extensionless HTML routes.
- Local network access for testing.

### Hosting

The main website and sandbox are hosted separately using GitHub Pages and custom domains.

| Component | Address |
|---|---|
| Main website | `gearworks.org` |
| Sandbox | `sandbox.gearworks.org` |

---

## Running Locally

### Requirements

- Python 3
- FastAPI
- Uvicorn
- A modern web browser

### Installation

Clone the repository:

```bash
git clone https://github.com/hiruevan/gearworks.git
cd gearworks
```

Install the server dependencies:

```bash
pip install fastapi uvicorn
```

### Starting the Server

Run:

```bash
python main.py
```

The development server starts on port `8000`.

Open:

```text
http://127.0.0.1:8000
```

The server also prints a local network address when available.

### Sandbox Development

The Gear Works editor relies on the separate sandbox repository for project execution.

Clone it separately:

```bash
git clone https://github.com/hiruevan/gearworks-sandbox.git
```

The sandbox must be hosted separately and configured with the appropriate editor origin.

For local development, make sure the editor and sandbox origin configurations match your local hosting setup.

See the [Sandbox Repository](https://github.com/hiruevan/gearworks-sandbox) for its architecture and configuration details.

---

## Repository Structure

```text
gearworks/
│
├── ace-editor/       # Ace Editor and extensions
├── docs/             # Documentation and extension tools
├── editor/           # Editor functionality
├── images/           # Images, logos, and icons
├── libraries/        # Supporting libraries
├── loaders/          # Project, asset, and extension loaders
├── samples/          # Example projects
├── templates/        # Project and page templates
├── tutorials/        # Tutorial materials
│
├── editor.html       # Main programming editor
├── index.html        # Website homepage
├── about.html        # About Gear Works
├── developers.html   # Developer documentation
├── docs.html         # Documentation page
├── projects.html     # Project browser
├── tutorials.html    # Tutorial browser
├── legal.html        # Legal information
│
├── gwstyles.css      # Main stylesheet
├── main.py           # FastAPI development server
├── LICENSE           # Gear Works License
└── README.md         # Project documentation
```

---

## Project Philosophy

Gear Works is built around three principles.

### Creativity First

Programming should be a creative activity. Users should be encouraged to experiment, explore ideas, and build things they find interesting.

### Learn by Building

The best way to understand programming is to use it. Gear Works emphasizes practical projects and experimentation rather than relying exclusively on predefined exercises.

### A Bridge to Real Development

Gear Works aims to help students transition from beginner-friendly programming environments to writing real JavaScript and developing their own software.

---

## Contributing

Contributions, suggestions, and improvements are welcome.

If you would like to contribute, you can explore the source code, report issues, or propose improvements through GitHub.

- [Main Repository](https://github.com/hiruevan/gearworks)
- [Report an Issue](https://github.com/hiruevan/gearworks/issues)
- [Sandbox Repository](https://github.com/hiruevan/gearworks-sandbox)

---

## Credits

**Project Leader:** Evan Hill

**Contributors:**
- Nathan Malaman
- Parker Budd
- Katie Kimmel

Gear Works is developed by its contributors as an independent educational programming project.

---

**Gear Works v1.2.2**

[Website](https://gearworks.org) · [GitHub](https://github.com/hiruevan/gearworks) · [Developer Documentation](https://gearworks.org/developers)
