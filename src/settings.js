window.GAME_SETTINGS = window.GAME_SETTINGS || {
  gameplay: {
    startingLives: 3,
    enemyCount: 10,
    enemySpeed: 120,
    enemySpeedGrowth: 1.08,
    miniBossRevives: 10,
    proximityAlertEnabled: true,
    proximityRadius: 140,
    onionsPerLevel: 8,
    bulletSpeed: 520,
    fireCooldownMs: 180,
    onionMove: true,
    onionSpeed: 80
  },
  scoring: { onionPoints: 10, enemyPoints: 25, levelClearBonus: 50 },
  assets: {
    background: "assets/background.png",
    player: "assets/ship.png",
    enemy: "assets/alien.png",
    onion: "assets/onion.png",
    miniBoss: "assets/mini-boss.png"
  },
  persistence: { scoreEndpoint: "/api/score" }
};
