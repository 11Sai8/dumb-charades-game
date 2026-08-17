import { useState, useEffect } from 'react';
import moviesData from './data/movies.json';
import { sounds } from './utils/sounds';

const ALL_INDUSTRIES = ['Bollywood', 'Tollywood', 'Kollywood', 'Hollywood'];
const DIFFICULTIES = ['All', 'Easy', 'Medium', 'Hard'];
const TIMER_OPTIONS = [30, 60, 90];
const ROUND_OPTIONS = [3, 5, 10];

function App() {
  // Navigation State: 'setup' | 'playing' | 'gameover'
  const [gameState, setGameState] = useState('setup');

  // Setup Configurations
  const [selectedIndustries, setSelectedIndustries] = useState(ALL_INDUSTRIES);
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [roundDuration, setRoundDuration] = useState(60);
  const [totalRounds, setTotalRounds] = useState(5);
  const [gameMode, setGameMode] = useState('solo');
  const [teamNames, setTeamNames] = useState({ teamA: 'Team Alpha', teamB: 'Team Beta' });

  // In-Game Active State
  const [filteredMovies, setFilteredMovies] = useState([]);
  const [currentMovie, setCurrentMovie] = useState(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [hintTier, setHintTier] = useState(0); // 0 = None, 1 = Cast (-2 pts), 2 = Clue (-5 pts total)
  const [timeLeft, setTimeLeft] = useState(60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [currentRoundNumber, setCurrentRoundNumber] = useState(1);

  // Score Tracking & Persistence
  const [soloScore, setSoloScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('dc_high_score');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [teamScores, setTeamScores] = useState({ teamA: 0, teamB: 0 });
  const [currentTeam, setCurrentTeam] = useState('teamA');
  const [matchHistory, setMatchHistory] = useState([]);

  // Handle Industry checkbox toggles
  const toggleIndustry = (industry) => {
    if (selectedIndustries.includes(industry)) {
      if (selectedIndustries.length > 1) {
        setSelectedIndustries(selectedIndustries.filter((item) => item !== industry));
      }
    } else {
      setSelectedIndustries([...selectedIndustries, industry]);
    }
  };

  // Timer Engine with Sound Ticks
  useEffect(() => {
    let interval = null;

    if (isTimerRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 5 && prev > 1) {
            sounds.playTick();
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timeLeft === 0 && isTimerRunning) {
      setIsTimerRunning(false);
      sounds.playPass();
    }

    return () => clearInterval(interval);
  }, [isTimerRunning, timeLeft]);

  // Start Game from Setup
  const startGame = () => {
    const validPool = moviesData.filter((movie) => {
      const matchIndustry = selectedIndustries.includes(movie.industry);
      const matchDifficulty = selectedDifficulty === 'All' || movie.difficulty === selectedDifficulty;
      return matchIndustry && matchDifficulty;
    });

    if (validPool.length === 0) {
      alert('No movies match your selected filters! Try selecting more industries or difficulties.');
      return;
    }

    setFilteredMovies(validPool);
    setSoloScore(0);
    setTeamScores({ teamA: 0, teamB: 0 });
    setCurrentTeam('teamA');
    setCurrentRoundNumber(1);
    setMatchHistory([]);
    setGameState('playing');

    loadNextMovie(validPool);
  };

  const loadNextMovie = (pool = filteredMovies) => {
    const randomMovie = pool[Math.floor(Math.random() * pool.length)];
    setCurrentMovie(randomMovie);
    setIsRevealed(false);
    setHintTier(0);
    setTimeLeft(roundDuration);
    setIsTimerRunning(false);
  };

  // Reveal movie and start timer
  const handleReveal = () => {
    setIsRevealed(true);
    setIsTimerRunning(true);
  };

  // Unlock progressive hints
  const unlockHint = () => {
    if (hintTier < 2) {
      setHintTier((prev) => prev + 1);
    }
  };

  // Calculate points for current round
  const getRoundPoints = () => {
    if (hintTier === 0) return 10;
    if (hintTier === 1) return 8;  // -2 penalty
    if (hintTier === 2) return 5;  // -5 penalty (-2 for cast, -3 for clue)
    return 0;
  };

  // Move to next turn & record history
  const handleTurnResult = (wasCorrect) => {
    const pointsWon = wasCorrect ? getRoundPoints() : 0;

    if (wasCorrect) {
      sounds.playCorrect();
      if (gameMode === 'solo') {
        setSoloScore((prev) => prev + pointsWon);
      } else {
        setTeamScores((prev) => ({
          ...prev,
          [currentTeam]: prev[currentTeam] + pointsWon,
        }));
      }
    } else {
      sounds.playPass();
    }

    // Save turn record to match recap
    setMatchHistory((prev) => [
      ...prev,
      {
        movie: currentMovie.title,
        industry: currentMovie.industry,
        difficulty: currentMovie.difficulty,
        actor: gameMode === 'solo' ? 'Solo' : teamNames[currentTeam],
        wasCorrect,
        points: pointsWon,
      },
    ]);

    // Check if the total set of rounds is completed
    const isLastTurn =
      gameMode === 'solo'
        ? currentRoundNumber >= totalRounds
        : currentRoundNumber >= totalRounds && currentTeam === 'teamB';

    if (isLastTurn) {
      setIsTimerRunning(false);

      if (gameMode === 'solo') {
        const finalScore = soloScore + pointsWon;
        if (finalScore > highScore) {
          setHighScore(finalScore);
          localStorage.setItem('dc_high_score', finalScore.toString());
        }
      }

      setGameState('gameover');
      return;
    }

    // Advance round / team
    if (gameMode === 'team') {
      if (currentTeam === 'teamB') {
        setCurrentRoundNumber((prev) => prev + 1);
        setCurrentTeam('teamA');
      } else {
        setCurrentTeam('teamB');
      }
    } else {
      setCurrentRoundNumber((prev) => prev + 1);
    }

    loadNextMovie();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
      <h1 className="text-3xl md:text-4xl font-extrabold mb-6 text-yellow-400 tracking-tight text-center">
        🎬 Dumb Charades
      </h1>

      {/* 1. SETUP SCREEN */}
      {gameState === 'setup' && (
        <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
          <h2 className="text-xl font-bold text-slate-200 border-b border-slate-800 pb-3">
            Game Setup ⚙️
          </h2>

          {/* Mode Select */}
          <div>
            <label className="text-xs font-semibold uppercase text-slate-400 block mb-2">Game Mode</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setGameMode('solo')}
                className={`py-2 px-4 rounded-xl font-semibold border transition cursor-pointer ${
                  gameMode === 'solo'
                    ? 'bg-yellow-500 text-slate-950 border-yellow-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                Solo Player 👤
              </button>
              <button
                onClick={() => setGameMode('team')}
                className={`py-2 px-4 rounded-xl font-semibold border transition cursor-pointer ${
                  gameMode === 'team'
                    ? 'bg-yellow-500 text-slate-950 border-yellow-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                Teams 👥
              </button>
            </div>
          </div>

          {/* Team Names Inputs */}
          {gameMode === 'team' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block font-medium">Team 1 Name</label>
                <input
                  type="text"
                  value={teamNames.teamA}
                  onChange={(e) => setTeamNames({ ...teamNames, teamA: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block font-medium">Team 2 Name</label>
                <input
                  type="text"
                  value={teamNames.teamB}
                  onChange={(e) => setTeamNames({ ...teamNames, teamB: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                />
              </div>
            </div>
          )}

          {/* Industries */}
          <div>
            <label className="text-xs font-semibold uppercase text-slate-400 block mb-2">Movie Industries</label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_INDUSTRIES.map((industry) => (
                <button
                  key={industry}
                  onClick={() => toggleIndustry(industry)}
                  className={`py-2 px-3 rounded-lg text-sm font-semibold border text-left flex justify-between items-center cursor-pointer ${
                    selectedIndustries.includes(industry)
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'bg-slate-800/60 border-slate-700 text-slate-400'
                  }`}
                >
                  <span>{industry}</span>
                  {selectedIndustries.includes(industry) && <span>✓</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <label className="text-xs font-semibold uppercase text-slate-400 block mb-2">Difficulty</label>
            <div className="grid grid-cols-4 gap-2">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff}
                  onClick={() => setSelectedDifficulty(diff)}
                  className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    selectedDifficulty === diff
                      ? 'bg-purple-600/30 border-purple-500 text-purple-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Timer & Total Rounds */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase text-slate-400 block mb-2">Timer per Turn</label>
              <div className="flex gap-1.5">
                {TIMER_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    onClick={() => setRoundDuration(sec)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      roundDuration === sec
                        ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase text-slate-400 block mb-2">Total Rounds</label>
              <div className="flex gap-1.5">
                {ROUND_OPTIONS.map((r) => (
                  <button
                    key={r}
                    onClick={() => setTotalRounds(r)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      totalRounds === r
                        ? 'bg-yellow-600/30 border-yellow-500 text-yellow-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Launch Button */}
          <button
            onClick={startGame}
            className="w-full bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold py-3.5 rounded-xl transition shadow-lg text-lg cursor-pointer"
          >
            Launch Game 🚀
          </button>
        </div>
      )}

      {/* 2. PLAYING SCREEN */}
      {gameState === 'playing' && currentMovie && (
        <div className="w-full max-w-md space-y-4">
          {/* Header Bar: Score, Round, Timer */}
          <div className="flex justify-between items-center gap-2">
            {gameMode === 'solo' ? (
              <div className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-center">
                <span className="text-[10px] text-slate-400 block font-semibold uppercase">Score</span>
                <span className="text-lg font-bold text-yellow-400">{soloScore}</span>
              </div>
            ) : (
              <div className="flex gap-1.5">
                <div className={`px-2.5 py-1.5 rounded-xl border text-center ${currentTeam === 'teamA' ? 'bg-blue-600/20 border-blue-500 text-blue-300 ring-1 ring-blue-400' : 'bg-slate-900 border-slate-800 opacity-50'}`}>
                  <span className="text-[10px] block font-semibold truncate max-w-[70px]">{teamNames.teamA}</span>
                  <span className="text-sm font-bold">{teamScores.teamA}</span>
                </div>
                <div className={`px-2.5 py-1.5 rounded-xl border text-center ${currentTeam === 'teamB' ? 'bg-purple-600/20 border-purple-500 text-purple-300 ring-1 ring-purple-400' : 'bg-slate-900 border-slate-800 opacity-50'}`}>
                  <span className="text-[10px] block font-semibold truncate max-w-[70px]">{teamNames.teamB}</span>
                  <span className="text-sm font-bold">{teamScores.teamB}</span>
                </div>
              </div>
            )}

            <div className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-center">
              <span className="text-[10px] text-slate-400 block font-semibold uppercase">Round</span>
              <span className="text-sm font-bold text-slate-200">{currentRoundNumber} / {totalRounds}</span>
            </div>

            <div className={`px-3 py-1.5 rounded-xl border text-center ${
              timeLeft <= 5 && isTimerRunning 
                ? 'bg-red-900/40 border-red-500 text-red-400 animate-pulse' 
                : 'bg-slate-900 border-slate-800 text-white'
            }`}>
              <span className="text-[10px] text-slate-400 block font-semibold uppercase">Time</span>
              <span className="text-lg font-mono font-bold">{timeLeft}s</span>
            </div>
          </div>

          {/* Active Turn Header for Teams */}
          {gameMode === 'team' && (
            <div className="text-center text-xs text-slate-400">
              Active Turn: <strong className="text-yellow-400">{teamNames[currentTeam]}</strong>
            </div>
          )}

          {/* Movie Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl text-center">
            <div className="flex justify-between items-center mb-4">
              <span className="bg-blue-600/20 text-blue-400 text-xs font-semibold px-3 py-1 rounded-full border border-blue-500/20">
                {currentMovie.industry}
              </span>
              <span className="bg-purple-600/20 text-purple-400 text-xs font-semibold px-3 py-1 rounded-full border border-purple-500/20">
                {currentMovie.difficulty}
              </span>
            </div>

            {!isRevealed ? (
              <div className="py-10 space-y-4">
                <p className="text-slate-400 text-sm">Pass device to the actor</p>
                <button
                  onClick={handleReveal}
                  className="w-full bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold py-4 rounded-xl transition shadow-lg text-lg cursor-pointer"
                >
                  Tap to Reveal Movie 👁️
                </button>
              </div>
            ) : (
              <div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-white my-6 tracking-wide">
                  {currentMovie.title}
                </h2>

                {/* Progressive Hint Drawer */}
                <div className="mb-6 space-y-2">
                  {hintTier >= 1 && (
                    <div className="bg-slate-800/80 rounded-xl p-3 text-left text-xs border border-slate-700">
                      <p><strong className="text-yellow-300">Cast:</strong> {currentMovie.hints.leadActor} &amp; {currentMovie.hints.leadActress}</p>
                    </div>
                  )}

                  {hintTier >= 2 && (
                    <div className="bg-slate-800/80 rounded-xl p-3 text-left text-xs border border-slate-700">
                      <p><strong className="text-yellow-300">Clue:</strong> {currentMovie.hints.clue}</p>
                    </div>
                  )}

                  {hintTier < 2 && (
                    <button
                      onClick={unlockHint}
                      className="text-xs text-yellow-400 hover:text-yellow-300 underline underline-offset-4 cursor-pointer block mx-auto"
                    >
                      {hintTier === 0 ? '💡 Need Cast Hint? (-2 pts)' : '🔍 Need Plot Clue? (-3 pts)'}
                    </button>
                  )}
                </div>

                {/* Turn Actions */}
                {timeLeft === 0 ? (
                  <div className="space-y-3">
                    <p className="text-red-400 font-bold">⏰ Time&apos;s Up!</p>
                    <button
                      onClick={() => handleTurnResult(false)}
                      className="w-full bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold py-3 rounded-xl transition cursor-pointer"
                    >
                      Next Turn 🎲
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => handleTurnResult(false)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-3 rounded-xl transition border border-slate-700 cursor-pointer"
                    >
                      Pass ⏭️
                    </button>
                    <button
                      onClick={() => handleTurnResult(true)}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl transition shadow-lg cursor-pointer"
                    >
                      Correct (+{getRoundPoints()}) ✅
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => setGameState('setup')}
            className="text-xs text-slate-500 hover:text-slate-400 underline block mx-auto cursor-pointer"
          >
            ← Quit to Setup
          </button>
        </div>
      )}

      {/* 3. GAME OVER & SCORECARD SCREEN */}
      {gameState === 'gameover' && (
        <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <span className="text-4xl">🏆</span>
            <h2 className="text-2xl font-extrabold text-yellow-400">Game Over!</h2>

            {/* Winner Announcements */}
            {gameMode === 'solo' ? (
              <div className="space-y-1">
                <p className="text-lg font-semibold text-slate-200">
                  Final Score: <span className="text-yellow-400 font-bold text-2xl">{soloScore}</span> pts
                </p>
                <p className="text-xs text-slate-400">
                  Personal Best: <span className="text-yellow-400 font-semibold">{highScore}</span> pts
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {teamScores.teamA === teamScores.teamB ? (
                  <p className="text-lg font-bold text-slate-300">It&apos;s a Tie! 🤝</p>
                ) : (
                  <p className="text-xl font-bold text-emerald-400">
                    🎉 {teamScores.teamA > teamScores.teamB ? teamNames.teamA : teamNames.teamB} Wins!
                  </p>
                )}
                <div className="flex justify-center gap-6 pt-2 text-sm">
                  <span className="text-blue-300 font-semibold">{teamNames.teamA}: {teamScores.teamA} pts</span>
                  <span className="text-purple-300 font-semibold">{teamNames.teamB}: {teamScores.teamB} pts</span>
                </div>
              </div>
            )}
          </div>

          {/* Match Recap Table */}
          <div>
            <h3 className="text-xs font-semibold uppercase text-slate-400 mb-3 border-b border-slate-800 pb-2">
              Match Recap ({matchHistory.length} Movies Played)
            </h3>
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {matchHistory.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3 flex justify-between items-center text-xs"
                >
                  <div className="space-y-0.5 text-left">
                    <span className="font-bold text-white block text-sm">{item.movie}</span>
                    <span className="text-slate-400">
                      {item.industry} • {item.difficulty} {gameMode === 'team' && `• ${item.actor}`}
                    </span>
                  </div>
                  <div className="text-right">
                    {item.wasCorrect ? (
                      <span className="text-emerald-400 font-bold">+{item.points} pts ✅</span>
                    ) : (
                      <span className="text-slate-500 font-medium">Passed ⏭️</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => setGameState('setup')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold py-3 rounded-xl border border-slate-700 transition cursor-pointer"
            >
              Change Setup ⚙️
            </button>
            <button
              onClick={startGame}
              className="bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold py-3 rounded-xl transition shadow-lg cursor-pointer"
            >
              Play Again 🔁
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;