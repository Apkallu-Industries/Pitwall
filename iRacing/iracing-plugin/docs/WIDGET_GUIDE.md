# 🎼 Widget Composer’s Guide

## 1. Introduction: Architecture as Orchestration
- **Philosophy**: “Every widget is an instrument in the symphony.”
- **Purpose**: Empower contributors to create their own overlay widgets.
- **Key Principle**: Extensibility, modularity, and clarity.

## 2. Getting Started
- **Prerequisites**
  - Basic JavaScript/TypeScript knowledge.
  - Familiarity with telemetry concepts (lap time, delta, inputs).
- **Setup**
  - Where to place widget files (e.g., `/widgets/custom/`).
  - How the system discovers and loads widgets.
- **Hello World Example**
  - Walkthrough of the provided `exampleWidget.js`.

## 3. Widget Anatomy: The Score for Your Instrument

Every widget in the Telemetry Symphony is an instrument, and its definition object is its musical score. This score tells the orchestra—our overlay system—what your instrument is called, what it does, and how it plays its part during the performance of a lap.

Let's dissect the score for a hypothetical instrument, `MyWidget`:

```javascript
export const MyWidget = {
  // --- The Instrument's Identity ---
  id: "my-unique-widget-id",
  name: "My Custom Widget",
  description: "Displays the driver's heart rate, if available.",
  version: "1.0.0",

  // --- The Performance Lifecycle ---
  init: (context) => { /* setup code */ },
  render: (telemetry, ui) => { /* drawing code */ },
  destroy: () => { /* cleanup code */ }
};
```

---

#### The Instrument's Identity

These properties are the metadata that introduce your widget to the conductor and the audience (the user in the Overlay tab).

-   `id` (string, required)
    -   **Purpose**: A unique, machine-readable identifier for your widget. It should be kebab-case and unique across all widgets. This is how the system remembers if the user has enabled your widget.
    -   **Example**: `"lap-time-delta-bar"`, `"rival-gap-tracker"`

-   `name` (string, required)
    -   **Purpose**: The human-readable name displayed in the Overlay settings tab.
    -   **Example**: `"Lap Time Delta Bar"`

-   `description` (string, required)
    -   **Purpose**: A short sentence explaining what your widget does. This appears as a tooltip or description in the settings, helping users understand its function.
    -   **Example**: `"Visualizes time gained or lost against your best lap in real-time."`

-   `version` (string, required)
    -   **Purpose**: The version of your widget, following standard semantic versioning (e.g., `1.0.0`). This helps with compatibility tracking in the future.

---

#### The Performance Lifecycle

These three functions—`init`, `render`, and `destroy`—are the heart of your widget's performance. They are the lifecycle methods that the overlay system calls at specific moments.

##### `init(context)`: The Tuning Room

-   **When it's called**: Once, when the widget is first loaded and enabled by the user.
-   **Purpose**: This is your setup phase. Use it for one-time initializations, such as setting up internal state, calculating constants, or logging a welcome message to the console.
-   **Parameters**:
    -   `context` (object): An object containing static session information, such as `trackName`, `carName`, and any user-configured settings for your widget.
-   **Example**:
    ```javascript
    init: (context) => {
      console.log(`Now tuning the '${MyWidget.name}' for ${context.carName} at ${context.trackName}.`);
      // You could initialize a lap history array here, for example.
      this.lapHistory = [];
    }
    ```

##### `render(telemetry, ui)`: Center Stage

-   **When it's called**: On every single telemetry update (tick), which can be up to 60 times per second. **Performance is critical here.**
-   **Purpose**: This is where your instrument plays its music. You will read the live `telemetry` data and use the `ui` helper functions to draw text, shapes, and icons on the screen.
-   **Parameters**:
    -   `telemetry` (object): A snapshot of the latest live telemetry data. (See Section 5 for a full list of available fields).
    -   `ui` (object): A collection of drawing functions, such as `ui.text()` and `ui.box()`. (See Section 4 for details).
-   **Example**:
    ```javascript
    render: (telemetry, ui) => {
      // Don't render if we're in the pits
      if (telemetry.OnPitRoad) {
        return;
      }
      const speedKph = (telemetry.Speed * 3.6).toFixed(0);
      ui.text(`Speed: ${speedKph} kph`, { x: 100, y: 50, color: '#FFFFFF' });
    }
    ```

##### `destroy()`: Packing Up the Instrument

-   **When it's called**: Once, when the widget is disabled or unloaded.
-   **Purpose**: This is your cleanup phase. Use it to clear any intervals, release resources, or perform any final actions before the widget is removed from the performance.
-   **Example**:
    ```javascript
    init: (context) => {
      // Example: Set up an interval that runs in the background
      this.myInterval = setInterval(() => {
        console.log('My widget is still alive!');
      }, 5000);
    },
    destroy: () => {
      // It's crucial to clean up the interval to prevent memory leaks
      clearInterval(this.myInterval);
      console.log(`'${MyWidget.name}' has left the stage.`);
    }
    ```

By composing these properties and functions, you create a complete score for your widget, ensuring it plays its part beautifully within the grand Telemetry Symphony.

## 4. The UI Palette: Drawing Your Music

Once your instrument is tuned (`init`) and receiving telemetry (`render`), it's time to play. The `ui` object passed to your `render` function is your palette of musical notes—a set of simple but powerful functions for drawing visuals onto the overlay canvas. Think of it as your sheet music staff, ready for your composition.

Every drawing function works with a simple coordinate system where `(0, 0)` is the top-left corner of the widget's container.

---

#### `ui.text(content, options)`: The Vocalist

This is the most fundamental instrument: the human voice. Use it to display text, numbers, and labels.

-   **`content`** (string): The text you want to display.
-   **`options`** (object):
    -   `x`, `y` (number): The coordinates for the text's anchor point.
    -   `fontSize` (number, optional): The font size in pixels. Default is `12`.
    -   `color` (string, optional): A CSS color string (e.g., `'#FFFFFF'`, `'lime'`). Default is `'white'`.
    -   `anchor` ('start' | 'middle' | 'end', optional): The text alignment relative to the `(x, y)` coordinate. Default is `'start'`.

**Example Score:**

```javascript
render: (telemetry, ui) => {
  const speedKph = (telemetry.Speed * 3.6).toFixed(0);
  ui.text(`Speed: ${speedKph} kph`, {
    x: 10,
    y: 20,
    fontSize: 16,
    color: '#e5e7eb'
  });
}
```

---

#### `ui.box(x, y, width, height, options)`: The Rhythmic Foundation

A simple box can serve as a background, a bar in a graph, or a container. It's the steady beat of the drum.

-   **`x`, `y`, `width`, `height`** (number): The dimensions and position of the box.
-   **`options`** (object):
    -   `color` (string, optional): The fill color of the box. Default is `'#333333'`.
    -   `opacity` (number, optional): A value from `0` to `1`. Default is `1`.

**Example Score:**

```javascript
render: (telemetry, ui) => {
  // Draw a background for a delta bar
  ui.box(0, 0, 200, 20, { color: '#1f2937' });

  // Draw the throttle bar itself
  const throttleWidth = telemetry.Throttle * 200;
  ui.box(0, 0, throttleWidth, 20, { color: '#22c55e' });
}
```
*(Note: `ui.box` is not yet implemented in the preview renderer, but it will be supported in the final overlay.)*

---

#### `ui.line(x1, y1, x2, y2, options)`: The Melody Line

Draw a straight line, perfect for creating graphs, dividers, or pointers. It's the soaring melody of a violin.

-   **`x1`, `y1`, `x2`, `y2`** (number): The start and end coordinates of the line.
-   **`options`** (object):
    -   `color` (string, optional): The color of the line. Default is `'white'`.
    -   `width` (number, optional): The stroke width of the line. Default is `1`.

**Example Score:**

```javascript
render: (telemetry, ui) => {
  // Draw a simple horizontal divider
  ui.line(10, 30, 190, 30, { color: '#4b5563', width: 2 });
}
```
*(Note: `ui.line` is not yet implemented in the preview renderer, but it will be supported in the final overlay.)*

---

#### `ui.icon(name, options)`: The Flourish

Add a symbolic touch with a pre-defined icon. It's the cymbal crash or trumpet flourish that adds character to your composition.

-   **`name`** (string): The ID of the icon (e.g., `'fuel'`, `'tire'`).
-   **`options`** (object):
    -   `x`, `y` (number): The top-left coordinate of the icon.
    -   `size` (number, optional): The width and height of the icon. Default is `16`.
    -   `color` (string, optional): The fill color of the icon. Default is `'white'`.

*(Note: `ui.icon` is not yet implemented. The list of available icons will be published here.)*

---

By combining these simple drawing primitives, you can compose visually rich and informative widgets that sing their data with clarity and style.


## 5. Telemetry Data Available
- **Lap Data** → `currentLapTime`, `bestLapTime`, `delta`.
- **Car State** → `speed`, `gear`, `rpm`, `throttle`, `brake`, `steering`.
- **Track State** → `lapDistPct`, `sector`, `corner`.
- **Session Info** → `sessionType`, `lapCount`, `position`.

(A full table of available fields will be included for quick reference.)

## 6. Best Practices
- Keep widgets lightweight (avoid heavy loops).
- Use consistent naming and IDs.
- Respect scale/opacity settings from the Overlay tab.
- Fail gracefully if telemetry data is missing.
- Write clear descriptions so users know what the widget does.

## 7. Packaging & Sharing
- How to bundle a widget (single JS file or folder).
- How to test locally.
- How to share with the community (GitHub, Marketplace).
- Attribution guidelines (credit composers).

## 8. Advanced Composition
- **Stateful Widgets** → Storing history across laps.
- **Interactive Widgets** → Responding to user input.
- **Composite Widgets** → Combining multiple data streams.
- **Persona‑Aware Widgets** → Tailoring output to driver profiles.

## 9. Troubleshooting
- Common errors (widget not loading, blank screen).
- Debugging tips (console logs, preview window).
- How to validate widget structure.

## 10. Closing Note
- Reaffirm the philosophy: “Every widget is a voice in the orchestra.”
- Encourage experimentation: “Start small, share often, and let the community hear your instrument.”
- Link to Composer’s Guide for Plugins (for deeper inspiration).