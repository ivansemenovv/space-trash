import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Platform,
  Image
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  runOnJS,
  interpolate,
  Easing,
  cancelAnimation
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const PLAYER_SIZE = 40;
const BULLET_SIZE = 8;
const ENEMY_SIZE = 35;
const TRASH_PARTICLE_SIZE = 20;
const FIRE_SIZE = 30;
const PLAYER_SPEED = 5;
const BULLET_SPEED = 8;
const ENEMY_SPEED = 2;
const FIRE_FALL_SPEED = 3;
const SHOOT_INTERVAL = 250;
const ENEMY_SPAWN_INTERVAL = 1500;

const GameScreen = () => {
  const [gameState, setGameState] = useState('menu'); // menu, playing, gameOver
  const [score, setScore] = useState(0);
  const [bullets, setBullets] = useState([]);
  const [enemies, setEnemies] = useState([]);
  const [trashPieces, setTrashPieces] = useState([]);
  const [fires, setFires] = useState([]);
  const [trashHeight, setTrashHeight] = useState(0);
  
  const playerX = useSharedValue(SCREEN_WIDTH / 2 - PLAYER_SIZE / 2);
  const playerY = useSharedValue(SCREEN_HEIGHT - 100);
  const gameLoopRef = useRef(null);
  const shootIntervalRef = useRef(null);
  const enemySpawnRef = useRef(null);
  const keysPressed = useRef(new Set());
  const nextBulletId = useRef(0);
  const nextEnemyId = useRef(0);
  const nextTrashId = useRef(0);
  const nextFireId = useRef(0);

  // Keyboard controls for web
  useEffect(() => {
    if (Platform.OS === 'web' && gameState === 'playing') {
      const handleKeyDown = (e) => {
        keysPressed.current.add(e.key.toLowerCase());
      };
      
      const handleKeyUp = (e) => {
        keysPressed.current.delete(e.key.toLowerCase());
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);

      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
      };
    }
  }, [gameState]);

  // Touch gesture for mobile
  const panGesture = Gesture.Pan()
    .enabled(gameState === 'playing')
    .onUpdate((event) => {
      const newX = event.absoluteX - PLAYER_SIZE / 2;
      playerX.value = Math.max(0, Math.min(SCREEN_WIDTH - PLAYER_SIZE, newX));
    });

  const playerAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: playerX.value },
        { translateY: playerY.value }
      ],
    };
  });

  const startGame = () => {
    setGameState('playing');
    setScore(0);
    setBullets([]);
    setEnemies([]);
    setTrashPieces([]);
    setFires([]);
    setTrashHeight(0);
    playerX.value = SCREEN_WIDTH / 2 - PLAYER_SIZE / 2;
    playerY.value = SCREEN_HEIGHT - 100;
    startGameLoop();
    startShooting();
    startEnemySpawn();
  };

  const gameOver = () => {
    setGameState('gameOver');
    stopGameLoop();
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const startGameLoop = () => {
    const loop = () => {
      updateGame();
      gameLoopRef.current = requestAnimationFrame(loop);
    };
    gameLoopRef.current = requestAnimationFrame(loop);
  };

  const stopGameLoop = () => {
    if (gameLoopRef.current) {
      cancelAnimationFrame(gameLoopRef.current);
    }
    if (shootIntervalRef.current) {
      clearInterval(shootIntervalRef.current);
    }
    if (enemySpawnRef.current) {
      clearInterval(enemySpawnRef.current);
    }
  };

  const startShooting = () => {
    shootIntervalRef.current = setInterval(() => {
      setBullets(prev => [...prev, {
        id: nextBulletId.current++,
        x: playerX.value + PLAYER_SIZE / 2 - BULLET_SIZE / 2,
        y: playerY.value
      }]);
    }, SHOOT_INTERVAL);
  };

  const startEnemySpawn = () => {
    enemySpawnRef.current = setInterval(() => {
      setEnemies(prev => [...prev, {
        id: nextEnemyId.current++,
        x: Math.random() * (SCREEN_WIDTH - ENEMY_SIZE),
        y: -ENEMY_SIZE
      }]);
    }, ENEMY_SPAWN_INTERVAL);
  };

  const updateGame = () => {
    // Update player position from keyboard
    if (Platform.OS === 'web') {
      if (keysPressed.current.has('arrowleft') || keysPressed.current.has('a')) {
        playerX.value = Math.max(0, playerX.value - PLAYER_SPEED);
      }
      if (keysPressed.current.has('arrowright') || keysPressed.current.has('d')) {
        playerX.value = Math.min(SCREEN_WIDTH - PLAYER_SIZE, playerX.value + PLAYER_SPEED);
      }
    }

    // Update bullets
    setBullets(prev => prev
      .map(bullet => ({ ...bullet, y: bullet.y - BULLET_SPEED }))
      .filter(bullet => bullet.y > -BULLET_SIZE)
    );

    // Update enemies
    setEnemies(prev => prev
      .map(enemy => ({ ...enemy, y: enemy.y + ENEMY_SPEED }))
      .filter(enemy => enemy.y < SCREEN_HEIGHT)
    );

    // Update fires
    setFires(prev => prev
      .map(fire => ({ ...fire, y: fire.y + FIRE_FALL_SPEED }))
      .filter(fire => fire.y < SCREEN_HEIGHT)
    );

    // Check collisions
    checkCollisions();

    // Check for crashed enemies
    checkCrashedEnemies();

    // Burn trash with fires
    burnTrash();

    // Update player Y position based on trash height
    const newPlayerY = SCREEN_HEIGHT - 100 - trashHeight;
    playerY.value = withTiming(newPlayerY, { duration: 300 });

    // Check game over
    if (trashHeight >= SCREEN_HEIGHT - 150) {
      gameOver();
    }
  };

  const checkCollisions = () => {
    setBullets(prevBullets => {
      setEnemies(prevEnemies => {
        const remainingEnemies = [...prevEnemies];
        const remainingBullets = [...prevBullets];
        const newFires = [];

        prevBullets.forEach(bullet => {
          const hitEnemyIndex = remainingEnemies.findIndex(enemy =>
            bullet.x < enemy.x + ENEMY_SIZE &&
            bullet.x + BULLET_SIZE > enemy.x &&
            bullet.y < enemy.y + ENEMY_SIZE &&
            bullet.y + BULLET_SIZE > enemy.y
          );

          if (hitEnemyIndex !== -1) {
            const hitEnemy = remainingEnemies[hitEnemyIndex];
            remainingEnemies.splice(hitEnemyIndex, 1);
            const bulletIndex = remainingBullets.findIndex(b => b.id === bullet.id);
            if (bulletIndex !== -1) {
              remainingBullets.splice(bulletIndex, 1);
            }
            
            setScore(prev => prev + 100);
            
            // Create fire at enemy position
            newFires.push({
              id: nextFireId.current++,
              x: hitEnemy.x,
              y: hitEnemy.y
            });

            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
          }
        });

        if (newFires.length > 0) {
          setFires(prev => [...prev, ...newFires]);
        }

        return remainingEnemies;
      });
      return prevBullets;
    });
  };

  const checkCrashedEnemies = () => {
    setEnemies(prev => {
      const crashed = prev.filter(enemy => enemy.y >= SCREEN_HEIGHT - trashHeight - ENEMY_SIZE);
      const remaining = prev.filter(enemy => enemy.y < SCREEN_HEIGHT - trashHeight - ENEMY_SIZE);

      if (crashed.length > 0) {
        const newTrash = crashed.map(enemy => ({
          id: nextTrashId.current++,
          x: enemy.x,
          y: SCREEN_HEIGHT - trashHeight - TRASH_PARTICLE_SIZE
        }));
        
        setTrashPieces(prevTrash => [...prevTrash, ...newTrash]);
        setTrashHeight(prev => prev + crashed.length * 15);
      }

      return remaining;
    });
  };

  const burnTrash = () => {
    setFires(prevFires => {
      return prevFires.filter(fire => {
        const burnedTrash = trashPieces.filter(trash =>
          fire.x < trash.x + TRASH_PARTICLE_SIZE &&
          fire.x + FIRE_SIZE > trash.x &&
          fire.y < trash.y + TRASH_PARTICLE_SIZE &&
          fire.y + FIRE_SIZE > trash.y
        );

        if (burnedTrash.length > 0) {
          setTrashPieces(prev => prev.filter(trash =>
            !burnedTrash.some(burned => burned.id === trash.id)
          ));
          setTrashHeight(prev => Math.max(0, prev - burnedTrash.length * 15));
          return false; // Remove fire after burning
        }
        return true;
      });
    });
  };

  useEffect(() => {
    return () => stopGameLoop();
  }, []);

  return (
    <View style={styles.container}>
      {gameState === 'menu' && (
        <View style={styles.menuContainer}>
          <Text style={styles.title}>SPACE TRASH</Text>
          <Text style={styles.subtitle}>Destroy targets before they pile up!</Text>
          <TouchableOpacity style={styles.button} onPress={startGame}>
            <Text style={styles.buttonText}>START GAME</Text>
          </TouchableOpacity>
          <Text style={styles.instructions}>
            {Platform.OS === 'web' 
              ? 'Use Arrow Keys or A/D to move'
              : 'Touch and drag to move'}
          </Text>
        </View>
      )}

      {gameState === 'playing' && (
        <View style={styles.gameContainer}>
          <View style={styles.scoreContainer}>
            <Text style={styles.scoreText}>Score: {score}</Text>
          </View>

          {/* Trash heap */}
          <View style={[styles.trashHeap, { height: trashHeight }]}>
            {trashPieces.map(trash => (
              <View
                key={trash.id}
                style={[
                  styles.trashPiece,
                  { left: trash.x, bottom: SCREEN_HEIGHT - trash.y - trashHeight }
                ]}
              />
            ))}
          </View>

          {/* Enemies */}
          {enemies.map(enemy => (
            <Animated.View
              key={enemy.id}
              style={[
                styles.enemy,
                { left: enemy.x, top: enemy.y }
              ]}
            />
          ))}

          {/* Bullets */}
          {bullets.map(bullet => (
            <Animated.View
              key={bullet.id}
              style={[
                styles.bullet,
                { left: bullet.x, top: bullet.y }
              ]}
            />
          ))}

          {/* Fires */}
          {fires.map(fire => (
            <Animated.View
              key={fire.id}
              style={[
                styles.fire,
                { left: fire.x, top: fire.y }
              ]}
            />
          ))}

          {/* Player */}
          <GestureDetector gesture={panGesture}>
            <Animated.View style={[styles.player, playerAnimatedStyle]}>
              <View style={styles.playerShip} />
            </Animated.View>
          </GestureDetector>
        </View>
      )}

      {gameState === 'gameOver' && (
        <View style={styles.gameOverContainer}>
          <Text style={styles.gameOverText}>GAME OVER</Text>
          <Text style={styles.finalScore}>Final Score: {score}</Text>
          <TouchableOpacity style={styles.button} onPress={startGame}>
            <Text style={styles.buttonText}>PLAY AGAIN</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000428',
    background: 'linear-gradient(to bottom, #000428, #004e92)',
  },
  menuContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameContainer: {
    flex: 1,
  },
  gameOverContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
    textShadowColor: '#00ffff',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#aaa',
    marginBottom: 40,
  },
  instructions: {
    fontSize: 14,
    color: '#888',
    marginTop: 20,
  },
  button: {
    backgroundColor: '#00ffff',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    marginTop: 20,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  scoreContainer: {
    position: 'absolute',
    top: 50,
    left: 20,
    zIndex: 1000,
  },
  scoreText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  player: {
    position: 'absolute',
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
  },
  playerShip: {
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    backgroundColor: '#00ffff',
    borderTopLeftRadius: PLAYER_SIZE / 2,
    borderTopRightRadius: PLAYER_SIZE / 2,
    borderBottomWidth: 5,
    borderBottomColor: '#0088aa',
  },
  bullet: {
    position: 'absolute',
    width: BULLET_SIZE,
    height: BULLET_SIZE * 2,
    backgroundColor: '#ffff00',
    borderRadius: BULLET_SIZE / 2,
    shadowColor: '#ffff00',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 5,
    shadowOpacity: 0.8,
  },
  enemy: {
    position: 'absolute',
    width: ENEMY_SIZE,
    height: ENEMY_SIZE,
    backgroundColor: '#ff0044',
    borderRadius: ENEMY_SIZE / 2,
    borderWidth: 2,
    borderColor: '#ff6688',
  },
  trashHeap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#4a4a4a',
    borderTopWidth: 2,
    borderTopColor: '#666',
  },
  trashPiece: {
    position: 'absolute',
    width: TRASH_PARTICLE_SIZE,
    height: TRASH_PARTICLE_SIZE,
    backgroundColor: '#666',
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#555',
  },
  fire: {
    position: 'absolute',
    width: FIRE_SIZE,
    height: FIRE_SIZE,
    backgroundColor: '#ff6600',
    borderRadius: FIRE_SIZE / 2,
    shadowColor: '#ff6600',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 10,
    shadowOpacity: 0.8,
  },
  gameOverText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#ff0044',
    marginBottom: 20,
  },
  finalScore: {
    fontSize: 24,
    color: '#fff',
    marginBottom: 40,
  },
});

export default GameScreen;