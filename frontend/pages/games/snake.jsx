import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Layout } from "../../components/Layout.jsx";
import { GlassPanel, GlassButton } from "../../components/glass/index.js";

const GRID_SIZE = 16;
const INITIAL_SNAKE = [
  { x: 8, y: 8 },
  { x: 7, y: 8 },
  { x: 6, y: 8 },
];
const INITIAL_DIRECTION = { x: 1, y: 0 };

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function createFood(occupiedCells) {
  const openCells = [];

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const cell = { x, y };
      if (!occupiedCells.some((occupied) => sameCell(occupied, cell))) {
        openCells.push(cell);
      }
    }
  }

  return openCells[Math.floor(Math.random() * openCells.length)] || { x: 4, y: 4 };
}

function getDirectionFromKey(key) {
  const normalized = key.toLowerCase();
  if (normalized === "arrowup" || normalized === "w") return { x: 0, y: -1 };
  if (normalized === "arrowdown" || normalized === "s") return { x: 0, y: 1 };
  if (normalized === "arrowleft" || normalized === "a") return { x: -1, y: 0 };
  if (normalized === "arrowright" || normalized === "d") return { x: 1, y: 0 };
  return null;
}

export default function Snake() {
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [food, setFood] = useState(() => createFood(INITIAL_SNAKE));
  const [direction, setDirection] = useState(INITIAL_DIRECTION);
  const [score, setScore] = useState(0);
  const [gameState, setGameState] = useState("ready");

  const speed = useMemo(() => Math.max(80, 190 - (snake.length - INITIAL_SNAKE.length) * 8), [snake.length]);
  const cells = useMemo(() => Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => ({
    x: index % GRID_SIZE,
    y: Math.floor(index / GRID_SIZE)
  })), []);

  const changeDirection = useCallback((nextDirection) => {
    if (!nextDirection) return;

    setDirection((current) => {
      if (current.x + nextDirection.x === 0 && current.y + nextDirection.y === 0) {
        return current;
      }
      return nextDirection;
    });

    setGameState((current) => (current === "ready" ? "playing" : current));
  }, []);

  const restart = useCallback(() => {
    setSnake(INITIAL_SNAKE);
    setFood(createFood(INITIAL_SNAKE));
    setDirection(INITIAL_DIRECTION);
    setScore(0);
    setGameState("playing");
  }, []);

  const step = useCallback(() => {
    setSnake((currentSnake) => {
      const head = currentSnake[0];
      const nextHead = { x: head.x + direction.x, y: head.y + direction.y };
      const ateFood = sameCell(nextHead, food);
      const bodyForCollision = ateFood ? currentSnake : currentSnake.slice(0, -1);
      const hitWall = nextHead.x < 0 || nextHead.y < 0 || nextHead.x >= GRID_SIZE || nextHead.y >= GRID_SIZE;
      const hitSelf = bodyForCollision.some((segment) => sameCell(segment, nextHead));

      if (hitWall || hitSelf) {
        setGameState("gameOver");
        return currentSnake;
      }

      const nextSnake = [nextHead, ...currentSnake];
      if (ateFood) {
        setScore((currentScore) => currentScore + 1);
        setFood(createFood(nextSnake));
        return nextSnake;
      }

      nextSnake.pop();
      return nextSnake;
    });
  }, [direction, food]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const nextDirection = getDirectionFromKey(event.key);
      if (!nextDirection) return;

      event.preventDefault();
      changeDirection(nextDirection);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [changeDirection]);

  useEffect(() => {
    if (gameState !== "playing") return undefined;

    const timer = window.setInterval(step, speed);
    return () => window.clearInterval(timer);
  }, [gameState, speed, step]);

  const statusText = (() => {
    if (gameState === "gameOver") return "Game Over";
    if (gameState === "ready") return "Use Arrow keys or WASD";
    return `Score ${score}`;
  })();

  const directionButtons = [
    { label: "Up", icon: ArrowUp, direction: { x: 0, y: -1 }, className: "col-start-2" },
    { label: "Left", icon: ArrowLeft, direction: { x: -1, y: 0 }, className: "col-start-1 row-start-2" },
    { label: "Down", icon: ArrowDown, direction: { x: 0, y: 1 }, className: "col-start-2 row-start-2" },
    { label: "Right", icon: ArrowRight, direction: { x: 1, y: 0 }, className: "col-start-3 row-start-2" },
  ];

  return (
    <Layout title="Snake" subtitle="MINI-GAMES ARCADE" backTo="/more/games">
      <div className="space-y-4">
        {/* Header / Stats Panel */}
        <GlassPanel className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 animate-pulse rounded-full bg-[#e9dcc9]" />
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e9dcc9]">Glass Arcade</p>
              </div>
              <h2 className="mt-1 text-2xl font-black text-white">{statusText}</h2>
            </div>

            <div className="flex gap-3">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score</p>
                <p className="text-2xl font-black text-[#e9dcc9]">{score}</p>
              </div>
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Speed</p>
                <p className="text-2xl font-black text-white">
                  {Math.max(1, Math.round((210 - speed) / 18))}
                </p>
              </div>
            </div>
          </div>
        </GlassPanel>

        {/* Game Board */}
        <GlassPanel className="p-4 md:p-6">
          <div className="snake-board relative mx-auto grid aspect-square w-full max-w-[26rem] overflow-hidden rounded-2xl border border-white/15 bg-[#070a10] p-1.5 shadow-inner">
            <div
              className="absolute inset-0 opacity-10 pointer-events-none"
              style={{
                backgroundImage: "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
                backgroundSize: `${100 / GRID_SIZE}% ${100 / GRID_SIZE}%`
              }}
            />

            {cells.map((cell) => {
              const segmentIndex = snake.findIndex((segment) => sameCell(segment, cell));
              const isSnake = segmentIndex !== -1;
              const isHead = segmentIndex === 0;
              const isFood = sameCell(food, cell);

              let cellStyle = "bg-transparent";
              let shadow = "";

              if (isHead) {
                cellStyle = "bg-[#e9dcc9] z-10 rounded-sm";
                shadow = "0 0 10px rgba(233, 220, 201, 0.7)";
              } else if (isSnake) {
                const opacity = Math.max(0.35, 1 - segmentIndex / snake.length);
                cellStyle = "bg-[#e9dcc9]/80 rounded-sm transition-all duration-100";
                shadow = `0 0 5px rgba(233, 220, 201, ${opacity * 0.5})`;
              } else if (isFood) {
                cellStyle = "bg-rose-400 rounded-full animate-pulse scale-75";
                shadow = "0 0 12px rgba(251, 113, 133, 0.85)";
              }

              return (
                <div
                  key={`${cell.x}-${cell.y}`}
                  className={`aspect-square m-[1px] ${cellStyle}`}
                  style={{ boxShadow: shadow, zIndex: isSnake ? 5 : 1 }}
                >
                  {isFood && (
                    <div className="flex h-full w-full items-center justify-center">
                      <span className="h-2 w-2 rounded-full bg-rose-400" />
                    </div>
                  )}
                  {isHead && (
                    <div className="relative h-full w-full">
                      <div
                        className="absolute bg-[#0b0e14] rounded-full w-1.5 h-1.5"
                        style={{
                          top: direction.y === 1 ? "auto" : "20%",
                          bottom: direction.y === -1 ? "auto" : "20%",
                          left: direction.x === 1 ? "auto" : "20%",
                          right: direction.x === -1 ? "auto" : "20%"
                        }}
                      />
                      <div
                        className="absolute bg-[#0b0e14] rounded-full w-1.5 h-1.5"
                        style={{
                          top: direction.y === 1 || direction.x !== 0 ? "auto" : "20%",
                          bottom: direction.y === -1 || direction.x !== 0 ? "auto" : "20%",
                          left: direction.x === 1 || direction.y !== 0 ? "auto" : "20%",
                          right: direction.x === -1 || direction.y !== 0 ? "auto" : "20%"
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Controls */}
          <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
            {/* Joystick D-PAD */}
            <div className="grid grid-cols-3 grid-rows-2 gap-2 justify-self-center">
              {directionButtons.map((item) => (
                <button
                  key={item.label}
                  onClick={() => changeDirection(item.direction)}
                  className={`tap group flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.15] bg-white/[0.08] text-white backdrop-blur-md transition-all hover:bg-white/[0.16] active:scale-95 ${item.className}`}
                  aria-label={item.label}
                >
                  <item.icon size={22} className="transition-transform group-hover:scale-110" />
                </button>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="grid gap-3 sm:w-48">
              <GlassButton
                onClick={() => setGameState("playing")}
                disabled={gameState === "playing"}
                variant="primary"
                className="h-12"
              >
                <Play size={16} />
                Start Game
              </GlassButton>
              <GlassButton onClick={restart} variant="glass" className="h-12">
                <RotateCcw size={16} />
                Restart
              </GlassButton>
            </div>
          </div>

          {gameState === "gameOver" && (
            <div className="mt-6 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-5 text-center">
              <p className="text-2xl font-black tracking-wide text-rose-300">GAME OVER</p>
              <p className="mt-1 text-sm font-bold text-slate-300">You scored {score} points</p>
            </div>
          )}
        </GlassPanel>
      </div>
    </Layout>
  );
}
