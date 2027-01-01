# Couch Mode UI and UX Design

## Frontend Architecture
Couch Mode is a premium, fullscreen "10-foot" interface designed primarily for arcade cabinets and living room TVs. It is completely driven by controller input and serves as the presentation layer for the underlying LaunchBox XML database.

## Theme System (WPF/XAML)
Couch Mode's theming engine is built entirely on Microsoft's Windows Presentation Foundation (WPF) using XAML.
- **Customization:** Users can edit XAML files directly or use third-party tools like the "Community Theme Creator" to visually design interfaces.
- **Structure:** Themes are stored in the `Themes/` directory. Each theme contains its own XAML files for different views (e.g., `WheelGamesView.xaml`, `TextListView.xaml`), along with a `Media/` folder for custom fonts, background videos, and overlay images.
- **Dynamic Elements:** Themes map dynamic LaunchBox data (e.g., `<Image Source="{Binding SelectedGame.BoxFrontImage}" />`) directly into the UI framework.

## Navigation and Views
Couch Mode is highly navigational and relies on nested menus (Platform Categories -> Platforms -> Games).

### Primary Views:
1. **Wheel View:** The iconic curved list of logos or boxes, popular in arcade setups. Can be vertical or horizontal.
2. **Text List:** A clean, fast-scrolling list of game titles, often paired with a large side panel for media and metadata.
3. **Wall View (Grid):** A grid of box art that scrolls horizontally or vertically.
4. **CoverFlow:** A 3D-styled, iTunes-like flipping of game boxes.

### Controller Navigation
- Full native support for DirectInput and XInput controllers (Xbox, DualShock/DualSense, Switch Pro).
- Controller Input Media Packs dynamically update UI prompts (e.g., "Press 'A' to Select" vs "Press 'X' to Select") based on the connected controller.
- Customizable mappings for functions like "Page Up/Down", "Switch View", "Search", "Play Random Game".

## Animations and Transitions
- XAML provides native animation support for UI elements (sliding in panels, fading text).
- **Transitions:** Couch Mode includes global transitions (Fade, Slide, Flip) when navigating between views or entering a platform. Themes can override these.
- **WpfAnimatedGif:** Integrated library to support animated GIFs within themes for characters or stylistic elements.

## Video Playback & Multimedia
Couch Mode acts as a heavy multimedia player:
- **Video Snaps:** Short gameplay clips play automatically when a game is highlighted.
- **Platform/Theme Videos:** Background looping videos specific to the console or system currently being viewed.
- **Startup Videos:** Custom videos played when Couch Mode is launched, masking the loading time of the XML database.
- **Background Music:** MP3s can play continuously while navigating, fading out gracefully when a game is launched or a video snap starts.

## Search and Filtering
- **Alphanumeric Search:** An on-screen keyboard (or controller mapping) allows jumping to specific letters.
- **Filtering:** Users can filter the current view by Favorites, Completed, Genres, or Play Modes on the fly via controller bumpers/triggers.

## Flow: Launching a Game
1. User highlights a game (media updates instantly in background).
2. User presses 'Select' (A).
3. Couch Mode transitions to a "Game Details" screen (optional, based on user settings).
4. User selects "Play".
5. Couch Mode triggers the Startup Screen (fades to black or shows a loading image).
6. Couch Mode minimizes or loses focus while the emulator takes over fullscreen.
7. Upon emulator exit, Couch Mode regains focus and restores the exact previous UI state.
