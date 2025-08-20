# Space Trash Game

A React Native space shooter game built with Expo SDK, featuring smooth 60fps gameplay using Reanimated.

## Setup Instructions

### 1. Create Project Directory
```bash
mkdir space-trash
cd space-trash
```

### 2. Create Files
Create the following files with the provided content:
- `package.json`
- `app.json`
- `eas.json`
- `babel.config.js`
- `App.js`
- `src/GameScreen.js`

### 3. Create Assets Directory
```bash
mkdir assets
```

Add placeholder images (you can use any 1024x1024 PNG images):
- `assets/icon.png` - App icon
- `assets/splash.png` - Splash screen
- `assets/adaptive-icon.png` - Android adaptive icon
- `assets/favicon.png` - Web favicon

### 4. Install Dependencies
```bash
npm install
```

### 5. Run the Game

#### For iOS Simulator:
```bash
npx expo start --ios
```

#### For Web:
```bash
npx expo start --web
```

#### For Physical iOS Device:
```bash
npx expo start
# Scan QR code with Expo Go app
```

## Building for iOS (without Xcode)

### 1. Install EAS CLI
```bash
npm install -g eas-cli
```

### 2. Configure EAS
```bash
eas login
eas build:configure
```

### 3. Build for iOS
```bash
eas build --platform ios --profile preview
```

## Game Controls

### Mobile (iOS/Android):
- Touch and drag the spacecraft to move left/right

### Web:
- Arrow Keys (←/→) or A/D keys to move

## Game Features
- Automatic continuous shooting
- Enemy targets spawn from top
- Destroyed enemies create fire that burns trash
- Undetroyed enemies create trash heap
- Game ends when trash reaches the top
- Score: 100 points per destroyed target

## Customization

### Adjust Game Difficulty
In `src/GameScreen.js`, modify these constants:
```javascript
const ENEMY_SPEED = 2;          // Increase for harder
const ENEMY_SPAWN_INTERVAL = 1500; // Decrease for more enemies
const SHOOT_INTERVAL = 250;     // Decrease for faster shooting
```

### Change Colors
Modify the styles in `GameScreen.js`:
- Player ship: `playerShip` style
- Enemies: `enemy` style
- Bullets: `bullet` style
- Fire: `fire` style

## Performance Tips
- The game uses Reanimated 3 for optimal performance
- Runs at 60fps on most devices
- Object pooling implemented for bullets/enemies
- Efficient collision detection

## Troubleshooting

### If animations are janky:
1. Ensure Reanimated plugin is in `babel.config.js`
2. Clear cache: `npx expo start -c`
3. Rebuild: `npx expo run:ios`

### For web keyboard issues:
- Ensure the game canvas has focus
- Click on the game area before using keyboard

## License
MIT